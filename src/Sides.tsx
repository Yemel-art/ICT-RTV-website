/* The two sides of the split (Dec 2026): Production (paid event coverage) and Media (what the station makes).
   Each opens on a full-screen hero that uses the same photo as its half of the split, so the wipe from the split
   lands on an identical frame. Then the side's own services, and at the end the other side, waiting to be opened. */
import {useEffect,useRef,useState} from 'react';import {useNavigate} from 'react-router-dom';import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';
import type {Lang,PageKey} from './i18n/routes';import {path} from './i18n/routes';import {NAV} from './i18n/messages';import L from './components/L';
import {useSlots,type Slot} from './slots';import {CATS,PKGS,EXTRA,DEFAULTS,fcfaFull} from './data/services';import {SP,sideImg,type Side} from './Split';import {wipe} from './transition';
gsap.registerPlugin(ScrollTrigger);
const pad=(i:number)=>String(i).padStart(2,'0');
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const X={en:{from:'From',quote:'Request a quote',all:'Full price list',other:'The other side',more:'Also',nego:'Price upon negotiation',
 tag:'We capture your moments. We preserve your memories.',visit:'Visit'},
fr:{from:'À partir de',quote:'Demander un devis',all:'Toute la grille tarifaire',other:'L’autre face',more:'Aussi',nego:'Prix à négocier',
 tag:'Nous capturons vos moments. Nous préservons vos souvenirs.',visit:'Visiter'}};
/* Media side: one row per thing the station makes. DRAFT copy. Photo: the menu preview photo of that page (else an example photo). */
const MEDIA:{k:PageKey;en:string;fr:string}[]=[
{k:'radio',en:'On air every week: programmes, presenters and the schedule.',fr:'À l’antenne chaque semaine : programmes, animateurs et grille.'},
{k:'tv',en:'Six formats, from Le Journal to Angle Mort and YAHBAD.',fr:'Six formats, du Journal à Angle Mort et YAHBAD.'},
{k:'podcasts',en:'Long conversations to watch or listen to.',fr:'De longues conversations à voir ou écouter.'},
{k:'news',en:'What is happening on campus, sourced and checked.',fr:'Ce qui se passe sur le campus, sourcé et vérifié.'},
{k:'events',en:'The dates to keep, and the events we cover.',fr:'Les dates à retenir et les événements que nous couvrons.'},
{k:'music',en:'Our music page, coming soon.',fr:'Notre page musique, bientôt.'}];
const MENU_FALLBACK:Partial<Record<PageKey,string>>={tv:'home.shows.1',news:'home.moments.2',events:'home.moments.3',radio:'home.moments.4',podcasts:'home.moments.5',music:'home.moments.6'};

function useSideMotion(root:React.RefObject<HTMLElement>,ready:boolean){useEffect(()=>{const el=root.current;if(!el||!ready||reduced())return;
const ctx=gsap.context(()=>{
 gsap.to('.side-hero img',{yPercent:12,scale:1.06,ease:'none',scrollTrigger:{trigger:'.side-hero',start:'top top',end:'bottom top',scrub:true}});
 gsap.utils.toArray<HTMLElement>('.side-row').forEach(r=>{
  gsap.fromTo(r,{y:60,opacity:0},{y:0,opacity:1,ease:'none',scrollTrigger:{trigger:r,start:'top 96%',end:'top 70%',scrub:1}});
  const ln=r.querySelector('.side-line');if(ln)gsap.fromTo(ln,{scaleX:0},{scaleX:1,ease:'none',scrollTrigger:{trigger:r,start:'top 92%',end:'top 60%',scrub:1}})});
},el);requestAnimationFrame(()=>ScrollTrigger.refresh());return()=>ctx.revert()},[ready])}

function Hero({side,lang,slots}:{side:Side;lang:Lang;slots:Record<string,Slot>}){const s=SP[lang][side],cr=slots['split.'+side]?.credit;
return(<header className={'side-hero sp-'+side}><img src={sideImg(side,slots)} alt="" data-hero/><i className="sp-veil"/>
<div className="side-hero-in"><p className="label"><span>{s.n}</span> — {s.k}</p><h1>{s.t}</h1><p className="lead">{s.d}</p>
{cr&&<p className="label side-cr">Photo: {cr}</p>}</div></header>)}

/* the other side, as a half-screen panel that opens with the same wipe */
function Other({side,lang,slots}:{side:Side;lang:Lang;slots:Record<string,Slot>}){const nav=useNavigate(),ref=useRef<HTMLAnchorElement>(null),s=SP[lang][side],x=X[lang];
return(<a ref={ref} href={path(side,lang)} className={'side-other sp-half sp-'+side} data-cursor="open" onClick={e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();wipe(nav,path(side,lang),ref.current!,side==='production'?1:-1)}}>
<img className="sp-img" src={sideImg(side,slots)} alt="" loading="lazy"/><i className="sp-veil"/>
<span className="sp-in"><span className="label sp-k">{x.other} · {s.n}</span><span className="sp-t">{s.t} <span aria-hidden="true">{side==='production'?'←':'→'}</span></span></span></a>)}

export function ProductionPage({lang}:{lang:Lang}){const x=X[lang],sl=useSlots(),[pr,setPr]=useState<Record<string,number[]>>({}),root=useRef<HTMLElement>(null);
useEffect(()=>{fetch('/api/prices').then(r=>r.json()).then(setPr).catch(()=>setPr({}))},[]);
useSideMotion(root,true);
const price=(id:string,i:number)=>fcfaFull((pr[id]?.[i]??DEFAULTS[id][i]),lang),min=(id:string)=>fcfaFull(Math.min(...(pr[id]?.length?pr[id]:DEFAULTS[id])),lang);
return(<main id="main" ref={root} className="side side-production"><Hero side="production" lang={lang} slots={sl}/>
<section className="side-body"><p className="side-tag">{x.tag}</p>
<ol className="side-list">{CATS.map((c,i)=>{const ph=sl[`services.${c.id}.photo`];return(<li key={c.id} className="side-row">
<i className="side-line" aria-hidden="true"/><span className="label side-n">{pad(i+1)}</span>
<div className="side-txt"><h2>{c[lang]}</h2><p className="price">{x.from} {min(c.id)}</p>
<details className="side-pk"><summary className="label">{lang==='fr'?'Les 5 formules':'The 5 packages'}</summary><dl>{PKGS[lang].map((n,k)=><div key={k}><dt>{n}</dt><dd className="price">{x.from} {price(c.id,k)}</dd></div>)}</dl></details>
<L to={`${path('quote',lang)}?cat=${c.id}`} className="block btn">{x.quote} · {c[lang]}</L></div>
<div className="side-ph">{ph?<img src={ph.path} alt="" loading="lazy"/>:<img src={`/placeholders/hero-${i%6+1}.jpg`} alt="" loading="lazy"/>}</div></li>)})}
<li className="side-row"><i className="side-line" aria-hidden="true"/><span className="label side-n">{pad(CATS.length+1)}</span><div className="side-txt"><h2>{x.more}</h2>
<dl>{EXTRA[lang].map((n,k)=><div key={k}><dt>{n}</dt><dd className="price">{x.nego}</dd></div>)}</dl></div>
<div className="side-ph"><img src={sl['production.extra']?.path||'/placeholders/hero-1.jpg'} alt="" loading="lazy"/></div></li></ol>
<p><L to={path('services',lang)} className="btn line">{x.all}</L> <L to={path('quote',lang)} className="block btn">{x.quote}</L></p></section>
<Other side="media" lang={lang} slots={sl}/></main>)}

export function MediaPage({lang}:{lang:Lang}){const x=X[lang],sl=useSlots(),root=useRef<HTMLElement>(null);useSideMotion(root,true);
const pic=(k:PageKey)=>sl['menu.'+k]||sl[MENU_FALLBACK[k]||''];
return(<main id="main" ref={root} className="side side-media"><Hero side="media" lang={lang} slots={sl}/>
<section className="side-body"><ol className="side-list">{MEDIA.map((m,i)=>{const ph=pic(m.k);return(<li key={m.k} className="side-row">
<i className="side-line" aria-hidden="true"/><span className="label side-n">{pad(i+1)}</span>
<div className="side-txt"><h2><L to={path(m.k,lang)}>{NAV[lang][m.k]}</L></h2><p>{m[lang]}</p><L to={path(m.k,lang)} className="btn line" ariaHidden>{x.visit} →</L></div>
<div className="side-ph">{ph?<img src={ph.path} alt="" loading="lazy"/>:<img src={`/placeholders/hero-${(i+3)%6+1}.jpg`} alt="" loading="lazy"/>}</div></li>)})}</ol></section>
<Other side="production" lang={lang} slots={sl}/></main>)}
