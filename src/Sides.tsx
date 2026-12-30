/* The two sides of the split (Dec 2026): Production (now the Creative Production & Communication Studio page,
   see src/Production.tsx) and Media (the web media of ICT University, left).
   Media opens on a full-screen hero that uses the same photo as its half of the split, so the wipe from the split
   lands on an identical frame; its six chapters moved from the home page (programmes, shows, now, podcasts, moments,
   team + figures). At the end of each side page, the other side waits as a full-width panel that opens with the same wipe. */
import {useEffect,useRef} from 'react';import {useNavigate} from 'react-router-dom';import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';
import type {Lang} from './i18n/routes';import {path} from './i18n/routes';import L from './components/L';
import {useSlots,type Slot,Pic} from './slots';import {SP,sideImg,sideSlot,type Side} from './Split';
import {wipe} from './transition';import {loadChapters,MediaSections,Marker,useMediaChapters,type ChapterData} from './Chapters';
import {bindScrollTriggers} from './scroll';import {bootHere} from './boot';
import {useState} from 'react';
gsap.registerPlugin(ScrollTrigger);bindScrollTriggers(ScrollTrigger.update);
const reduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const X={en:{other:'The other side',ctaM:'Watch the shows',ctaM2:'All programmes'},
fr:{other:'L’autre face',ctaM:'Voir les émissions',ctaM2:'Tous les programmes'}};

/* Hero parallax only: the photo drifts slightly deeper behind the title. */
function useHeroMotion(root:React.RefObject<HTMLElement>,ready:boolean){useEffect(()=>{const el=root.current;if(!el||!ready||reduced())return;
const ctx=gsap.context(()=>{gsap.to('.side-hero-bg img',{yPercent:12,scale:1.06,ease:'none',scrollTrigger:{trigger:'.side-hero',start:'top top',end:'bottom top',scrub:true}})},el);
requestAnimationFrame(()=>ScrollTrigger.refresh());return()=>ctx.revert()},[ready])}

function Hero({side,lang,slots,cta}:{side:Side;lang:Lang;slots:Record<string,Slot>;cta?:React.ReactNode}){const s=SP[lang][side],sl=sideSlot(side,slots),cr=sl?.credit;
return(<header className={'side-hero sp-'+side}><div className="side-hero-bg" aria-hidden="true"><Pic path={sideImg(side,slots)} thumb={sl?.thumb} srcset={sl?.srcset} sizes="100vw" dataHero fetchpriority="high"/><i className="sp-veil"/></div>
<div className="side-hero-in"><p className="label"><span>{s.n}</span> — ICT.RTV · {s.k}</p><h1>{s.t}</h1><p className="lead">{s.d}</p>
{cta&&<p className="side-cta">{cta}</p>}
{cr&&<p className="label side-cr">Photo: {cr}</p>}</div></header>)}

/* the other side, as a half-screen panel that opens with the same wipe */
export function Other({side,lang,slots}:{side:Side;lang:Lang;slots:Record<string,Slot>}){const nav=useNavigate(),ref=useRef<HTMLAnchorElement>(null),s=SP[lang][side],x=X[lang];
return(<a ref={ref} href={path(side,lang)} className={'side-other sp-half sp-'+side} data-cursor="open" onClick={e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();wipe(nav,path(side,lang),ref.current!,side==='production'?1:-1)}}>
<Pic path={sideImg(side,slots)} thumb={sideSlot(side,slots)?.thumb} srcset={sideSlot(side,slots)?.srcset} sizes="100vw" cls="sp-img" loading="lazy"/><i className="sp-veil"/>
<span className="sp-in"><span className="label sp-k">{x.other} · {s.n}</span><span className="sp-t">{s.t} <span aria-hidden="true">{side==='production'?'→':'←'}</span></span></span></a>)}

export function MediaPage({lang}:{lang:Lang}){const x=X[lang],sl=useSlots(),root=useRef<HTMLElement>(null),[d,setD]=useState<ChapterData|null>(()=>bootHere()?.chapters||null);
useEffect(()=>{if(bootHere()?.chapters)return;let live=true;loadChapters().then(v=>{if(live)setD(v)});return()=>{live=false}},[]);
useHeroMotion(root,!!d);useMediaChapters(root,!!d,lang);
return(<main id="main" ref={root} className="side side-media">
<Hero side="media" lang={lang} slots={sl} cta={<><L to={path('tv',lang)} className="block btn">{x.ctaM}</L><L to={path('radio',lang)} className="btn line">{x.ctaM2}</L></>}/>
{d&&<><MediaSections lang={lang} d={d}/><Marker lang={lang}/></>}
<Other side="production" lang={lang} slots={sl}/></main>)}
