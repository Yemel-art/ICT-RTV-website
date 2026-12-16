/* Home hero slideshow (Dec 2026): "a video made of many photos". Up to 6 photos (admin > Photos du site > Accueil,
   placeholders until the first one is added) crossfade every 5.5 s, each with its own slow camera move, so the
   background feels like footage. The brand's dot device counts the photos (● ○ ○); a dot jumps to its photo.
   Pauses off screen, in a background tab, and with the Pause button (WCAG 2.2.2).
   Reduced motion: the first photo only, no movement. */
import {useEffect,useRef,useState} from 'react';
import type {Lang} from './i18n/routes';import type {Slot} from './slots';
const HOLD=5500;/* owner: 5-6 s per photo */
const PH=[1,2,3,4,5,6].map(i=>({path:`/placeholders/hero-${i}.jpg`,credit:''}));
/* camera moves, one per slide: origin of the zoom, so no two photos move the same way */
const MOVES=['20% 30%','80% 40%','50% 80%','30% 70%','70% 20%','50% 50%'];
const T={en:{pause:'Pause slideshow',play:'Play slideshow',photo:'Photo'},fr:{pause:'Mettre le diaporama en pause',play:'Lire le diaporama',photo:'Photo'}};
export function heroSlides(slots?:Record<string,Slot>){const own=[1,2,3,4,5,6].map(i=>slots?.['home.hero.slide.'+i]).filter(Boolean) as Slot[];return own.length?own:PH}

export function Slides({slots,clone,lang,onCredit}:{slots?:Record<string,Slot>;clone?:boolean;lang:Lang;onCredit?:(c:string)=>void}){
const list=heroSlides(slots),[i,setI]=useState(0),[out,setOut]=useState(-1),[paused,setPaused]=useState(()=>sessionStorage.getItem('heroPaused')==='1'),
 [seen,setSeen]=useState(true),box=useRef<HTMLDivElement>(null),t=T[lang];
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
useEffect(()=>{const b=box.current;if(!b)return;const io=new IntersectionObserver(([e])=>setSeen(e.isIntersecting),{threshold:.05});io.observe(b);
 const vis=()=>setSeen(!document.hidden&&b.getBoundingClientRect().bottom>0);document.addEventListener('visibilitychange',vis);return()=>{io.disconnect();document.removeEventListener('visibilitychange',vis)}},[]);
const goTo=(n:number)=>{setOut(i);setI((n+list.length)%list.length)};
useEffect(()=>{if(still||clone||paused||!seen||list.length<2)return;const id=setTimeout(()=>goTo(i+1),HOLD);return()=>clearTimeout(id)},[i,paused,seen,list.length,still,clone]);
useEffect(()=>{if(out<0)return;const id=setTimeout(()=>setOut(-1),2000);return()=>clearTimeout(id)},[out]);
/* preload the next photo */
useEffect(()=>{const n=list[(i+1)%list.length];if(n){const im=new Image();im.src=n.path}},[i,list]);
useEffect(()=>{onCredit?.(list[i]?.credit||'')},[i,list]);
const toggle=()=>{const p=!paused;setPaused(p);sessionStorage.setItem('heroPaused',p?'1':'0')};
return(<><div ref={box} className={'hero-media hs'+(paused||!seen?' is-paused':'')} aria-hidden="true">
{list.map((s,k)=><img key={s.path} src={s.path} alt="" className={'hs-img'+(k===i?' on':'')+(k===out?' out':'')} style={{transformOrigin:MOVES[k%MOVES.length]}}
 loading={k===0?undefined:'lazy'} fetchPriority={k===0&&!clone?'high':undefined} decoding="async" draggable={false}/>)}
<i className="hero-veil"/></div>
{!clone&&list.length>1&&<div className="hs-ui"><ol className="hs-dots">{list.map((_,k)=><li key={k}><button type="button" aria-label={`${t.photo} ${k+1} / ${list.length}`} aria-current={k===i||undefined} onClick={()=>k!==i&&goTo(k)}/></li>)}</ol>
{!still&&<button type="button" className="hero-pp label" aria-pressed={paused} onClick={toggle}><i aria-hidden="true" className={paused?'is-play':'is-pause'}/>{paused?t.play:t.pause}</button>}</div>}</>)}
