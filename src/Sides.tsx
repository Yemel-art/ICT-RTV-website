/* The two sides of the split (Dec 2026; pages rebuilt 25 Dec v2): Production (paid event coverage, right) and
   Media (the web media of ICT University, left). Each opens on a full-screen hero that uses the same photo as its
   half of the split, so the wipe from the split lands on an identical frame.
   Production: services with their 5 starting-price packages, extra services, quote + full price list.
   Media: the six media chapters moved from the home page (programmes, shows, now, podcasts, moments, team + figures).
   At the end of each page, the other side waits as a full-width panel that opens with the same wipe. */
import {useEffect,useRef,useState} from 'react';import {useNavigate} from 'react-router-dom';import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';
import type {Lang} from './i18n/routes';import {path} from './i18n/routes';import L from './components/L';
import {useSlots,type Slot} from './slots';import {CATS,PKGS,EXTRA,DEFAULTS,fcfaFull} from './data/services';import {SP,sideImg,type Side} from './Split';import {wipe} from './transition';
import {useReveal} from './reveal';import {loadChapters,MediaSections,Marker,useMediaChapters,type ChapterData} from './Chapters';
gsap.registerPlugin(ScrollTrigger);
const pad=(i:number)=>String(i).padStart(2,'0');
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const X={en:{from:'From',quote:'Request a quote',all:'Full price list',other:'The other side',more:'Also',nego:'Price upon negotiation',
 why:'Our services',packages:'The 5 packages',
 tag:'We capture your moments. We preserve your memories.',
 ctaP:'Request a quote',ctaP2:'Full price list',ctaM:'Watch the shows',ctaM2:'All programmes'},
fr:{from:'À partir de',quote:'Demander un devis',all:'Toute la grille tarifaire',other:'L’autre face',more:'Aussi',nego:'Prix à négocier',
 why:'Nos prestations',packages:'Les 5 formules',
 tag:'Nous capturons vos moments. Nous préservons vos souvenirs.',
 ctaP:'Demander un devis',ctaP2:'Toute la grille tarifaire',ctaM:'Voir les émissions',ctaM2:'Tous les programmes'}};

/* Hero parallax only: the photo drifts slightly deeper behind the title. */
function useHeroMotion(root:React.RefObject<HTMLElement>,ready:boolean){useEffect(()=>{const el=root.current;if(!el||!ready||reduced())return;
const ctx=gsap.context(()=>{gsap.to('.side-hero-bg>img',{yPercent:12,scale:1.06,ease:'none',scrollTrigger:{trigger:'.side-hero',start:'top top',end:'bottom top',scrub:true}})},el);
requestAnimationFrame(()=>ScrollTrigger.refresh());return()=>ctx.revert()},[ready])}

function Hero({side,lang,slots,cta}:{side:Side;lang:Lang;slots:Record<string,Slot>;cta?:React.ReactNode}){const s=SP[lang][side],cr=slots['split.'+side]?.credit;
return(<header className={'side-hero sp-'+side}><div className="side-hero-bg" aria-hidden="true"><img src={sideImg(side,slots)} alt="" data-hero/><i className="sp-veil"/></div>
<div className="side-hero-in"><p className="label"><span>{s.n}</span> — ICT.RTV · {s.k}</p><h1>{s.t}</h1><p className="lead">{s.d}</p>
{cta&&<p className="side-cta">{cta}</p>}
{cr&&<p className="label side-cr">Photo: {cr}</p>}</div></header>)}

/* the other side, as a half-screen panel that opens with the same wipe */
function Other({side,lang,slots}:{side:Side;lang:Lang;slots:Record<string,Slot>}){const nav=useNavigate(),ref=useRef<HTMLAnchorElement>(null),s=SP[lang][side],x=X[lang];
return(<a ref={ref} href={path(side,lang)} className={'side-other sp-half sp-'+side} data-cursor="open" onClick={e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();wipe(nav,path(side,lang),ref.current!,side==='production'?1:-1)}}>
<img className="sp-img" src={sideImg(side,slots)} alt="" loading="lazy"/><i className="sp-veil"/>
<span className="sp-in"><span className="label sp-k">{x.other} · {s.n}</span><span className="sp-t">{s.t} <span aria-hidden="true">{side==='production'?'→':'←'}</span></span></span></a>)}

export function ProductionPage({lang}:{lang:Lang}){const x=X[lang],sl=useSlots(),[pr,setPr]=useState<Record<string,number[]>>({}),root=useRef<HTMLElement>(null);
useEffect(()=>{fetch('/api/prices').then(r=>r.json()).then(setPr).catch(()=>setPr({}))},[]);
useHeroMotion(root,true);useReveal();
const price=(id:string,i:number)=>fcfaFull((pr[id]?.[i]??DEFAULTS[id][i]),lang),min=(id:string)=>fcfaFull(Math.min(...(pr[id]?.length?pr[id]:DEFAULTS[id])),lang);
return(<main id="main" ref={root} className="side side-production">
<Hero side="production" lang={lang} slots={sl} cta={<><L to={path('quote',lang)} className="block btn">{x.ctaP}</L><L to={path('services',lang)} className="btn line">{x.ctaP2}</L></>}/>
<section className="prod"><div className="prod-head" data-reveal><p className="label">{x.why}</p><p className="prod-tag">{x.tag}</p></div>
<ul className="prod-grid">{CATS.map((c,i)=>{const ph=sl[`services.${c.id}.photo`];return(<li key={c.id} className="prod-card" data-reveal>
<div className="prod-ph"><img src={ph?.thumb||ph?.path||`/placeholders/hero-${i%6+1}.jpg`} alt="" loading="lazy"/><span className="label prod-n">{pad(i+1)}</span></div>
<div className="prod-info"><h2>{c[lang]}</h2><p className="price">{x.from} {min(c.id)}</p>
<details className="prod-pk"><summary className="label">{x.packages}</summary><dl>{PKGS[lang].map((n,k)=><div key={k}><dt>{n}</dt><dd className="price">{x.from} {price(c.id,k)}</dd></div>)}</dl></details>
<L to={`${path('quote',lang)}?cat=${c.id}`} className="block btn">{x.quote} · {c[lang]}</L></div></li>)})}</ul>
<section className="prod-extra" data-reveal><div className="prod-extra-ph"><img src={sl['production.extra']?.thumb||sl['production.extra']?.path||'/placeholders/hero-1.jpg'} alt="" loading="lazy"/></div>
<div><p className="label">{pad(CATS.length+1)}</p><h2>{x.more}</h2><dl>{EXTRA[lang].map((n,k)=><div key={k}><dt>{n}</dt><dd className="price">{x.nego}</dd></div>)}</dl></div></section>
<p className="prod-cta"><L to={path('quote',lang)} className="block btn">{x.ctaP}</L><L to={path('services',lang)} className="btn line">{x.all}</L></p></section>
<Other side="media" lang={lang} slots={sl}/></main>)}

export function MediaPage({lang}:{lang:Lang}){const x=X[lang],sl=useSlots(),root=useRef<HTMLElement>(null),[d,setD]=useState<ChapterData|null>(null);
useEffect(()=>{let live=true;loadChapters().then(v=>{if(live)setD(v)});return()=>{live=false}},[]);
useHeroMotion(root,true);useMediaChapters(root,!!d,lang);
return(<main id="main" ref={root} className="side side-media">
<Hero side="media" lang={lang} slots={sl} cta={<><L to={path('tv',lang)} className="block btn">{x.ctaM}</L><L to={path('radio',lang)} className="btn line">{x.ctaM2}</L></>}/>
{d&&<><MediaSections lang={lang} d={d}/><Marker lang={lang}/></>}
<Other side="production" lang={lang} slots={sl}/></main>)}
