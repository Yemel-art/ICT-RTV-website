import {useEffect,useState} from 'react';import {bootHere} from './boot';import type {Lang,PageKey} from './i18n/routes';import {NAV} from './i18n/messages';import {useSlots,SlotImg} from './slots';import {useReveal} from './reveal';import {PageCrumbs} from './components/Breadcrumb';
const Z={en:{none:'Official email, phone numbers and social links will appear here once they are entered in the admin.',call:'Call',wa:'WhatsApp',s:'Social media'},
fr:{none:'L’e-mail officiel, les numéros et les réseaux sociaux s’afficheront ici une fois saisis dans l’administration.',call:'Appeler',wa:'WhatsApp',s:'Réseaux sociaux'}};
/* Official accounts (brain: ICT.RTV - Comptes et réseaux, state 23/11/2026). The admin Settings URLs, when filled,
   override these for Facebook, Instagram, YouTube and TikTok; the others use the handle shown in the brain. */
export const SOCIALS:{key:string;name:string;handle:string;url:string}[]=[
 {key:'instagram',name:'Instagram',handle:'@ict.rtv',url:'https://www.instagram.com/ict.rtv/'},
 {key:'tiktok',name:'TikTok',handle:'@ictrtv',url:'https://www.tiktok.com/@ictrtv'},
 {key:'youtube',name:'YouTube',handle:'@ICT-RTV',url:'https://www.youtube.com/@ICT-RTV'},
 {key:'facebook',name:'Facebook',handle:'@ICT.RTVWeb',url:'https://www.facebook.com/ICT.RTVWeb'},
 {key:'x',name:'X',handle:'@ICTRTV',url:'https://x.com/ICTRTV'},
 {key:'threads',name:'Threads',handle:'@ict.rtv',url:'https://www.threads.net/@ict.rtv'},
 {key:'snapchat',name:'Snapchat',handle:'ictrtv',url:'https://www.snapchat.com/add/ictrtv'}];
export function ContactInfo({lang}:{lang:Lang}){const z=Z[lang],[s,setS]=useState<Record<string,string>|null>(()=>bootHere()?.settings||null);
useEffect(()=>{if(bootHere()?.settings)return;fetch('/api/settings').then(r=>r.json()).then(setS).catch(()=>setS({}))},[]);
if(!s)return null;const wa=(s.whatsapp||'').replace(/\D/g,''),soc=SOCIALS.map(a=>[a.key,a.name,s[a.key]||a.url] as const);
return(<ul className="cinfo">{s.email&&<li><a href={'mailto:'+s.email}>{s.email}</a></li>}{s.phone&&<li><a href={'tel:'+s.phone.replace(/[^\d+]/g,'')}>{z.call} {s.phone}</a></li>}
{wa&&<li><a href={'https://wa.me/'+wa} target="_blank" rel="noopener noreferrer">{z.wa} ↗</a></li>}{soc.map(([k,n,u])=><li key={k}><a href={u} target="_blank" rel="noopener noreferrer">{n} ↗</a></li>)}</ul>)}
/* About copy comes from the brand guidelines v1.2 (section 03). French = DRAFT translation, to review. */
const AB={en:{lead:'ICT.RTV is the student web media of ICT University: the news that matters to young Cameroonians, fact-checked and told in their own words, in French and English.',h:['Direct','Sourced','Relatable'],nl:'What ICT.RTV is not',nh:'Not partisan, not sensationalist, not “corporate”.',nt:'Never a party colour or symbol.',
p:['We talk like friends. One idea per visual, the keyword up front, zero jargon.','Every figure shows its source on screen.','Real faces and real places from Cameroon. Their topics: studies, money, social media, health.']},
fr:{lead:'ICT.RTV est le web média étudiant d’ICT University : l’actualité qui compte pour les jeunes Camerounais, vérifiée et racontée avec leurs mots, en français et en anglais.',h:['Direct','Sourcé','Proche'],nl:'Ce qu’ICT.RTV n’est pas',nh:'Ni partisan, ni sensationnaliste, ni « corporate ».',nt:'Jamais une couleur ni un symbole de parti.',
p:['On parle comme des amis. Une idée par visuel, le mot-clé en premier, zéro jargon.','Chaque chiffre affiche sa source à l’écran.','De vrais visages et de vrais lieux du Cameroun. Leurs sujets : études, argent, réseaux sociaux, santé.']}};
const SOON={en:{radio:'Programmes will be presented here.',music:'The Music page is reserved for a future phase.'},fr:{radio:'Les programmes seront présentés ici.',music:'La page Musique est réservée à une prochaine phase.'}};
export function About({lang}:{lang:Lang}){const a=AB[lang],sl=useSlots();useReveal();
return(<main id="main" className="page about"><PageCrumbs lang={lang} k="about"/><p className="label">ICT.RTV</p><h1>{lang==='fr'?<>Le média des <span className="block">Gen Z</span></>:<>Cameroon’s Gen Z media, <span className="block">made by Gen Z</span></>}</h1><p className="lead">{a.lead}</p><SlotImg s={sl['about.main']} cls="about-img" alt={NAV[lang].about+' · ICT.RTV'}/>
<div className="cline" data-reveal/><div className="vals">{a.h.map((h,i)=><div className="val" key={h} data-reveal><span className="label">{'0'+(i+1)}</span><h2>{h}</h2><p>{a.p[i]}</p></div>)}</div>
<section className="not" data-reveal><p className="label">{a.nl}</p><h2>{a.nh}</h2><p className="lead">{a.nt}</p></section></main>)}
export function Soon({k,lang}:{k:'radio'|'music';lang:Lang}){return(<main id="main" className="page"><PageCrumbs lang={lang} k={k as PageKey}/><p className="label">ICT.RTV</p><div className="slit"><h1>{NAV[lang][k as PageKey]}</h1></div><p className="note">{SOON[lang][k]}</p></main>)}
