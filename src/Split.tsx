/* Production / Media split (Dec 2026; 25 Dec v2: Media on the left, Production on the right).
   25 Dec v3: one photo per side (no slideshow); on the home screen each side can play a YouTube video instead
   (vids prop, muted autoplay loop; photo underneath as poster / fallback, and when motion is reduced or paused).
   The split IS the home page's first screen, under the slogan.
   Default share: Media 85% (left) / Production 15% (right). Hovering Production widens it to the mirror share
   (15 / 85) and its jobs list + CTA rise; hovering Media widens it slightly. Both halves cover the whole row and are
   cut with clip-path (only repaints, never relayout). The narrow side shows its name in big uppercase upright letters
   stacked the full height of its pole, along the divider. An arrow button glued to the divider switches sides.
   Phones and tablets (no hover): still horizontal, Media 90% / Production 10%; a tap on the narrow side widens it.
   Clicking opens the side's page via wipe() in src/transition.ts (Media leaves to the left, Production to the right).
   Photos: admin > Photos du site > Production / Média; placeholders until then. */
import {useEffect,useRef,useState} from 'react';import {useNavigate} from 'react-router-dom';
import type {Lang} from './i18n/routes';import {path} from './i18n/routes';import {Pic,type Slot} from './slots';import {wipe} from './transition';import {ytId,ytEmbed} from './yt';
export type Side='production'|'media';
export type HeroVids=Record<Side,string|null>;
export const SIDE_IMG:Record<Side,string>={production:'/placeholders/split-production.jpg',media:'/placeholders/split-media.jpg'};
export const sideSlot=(s:Side,slots?:Record<string,Slot>)=>slots?.['split.'+s];
export const sideImg=(s:Side,slots?:Record<string,Slot>)=>sideSlot(s,slots)?.path||SIDE_IMG[s];
/* DRAFT copy (French to review) — ICT.RTV is a web media: no TV channel, no radio station. */
export const SP={en:{
 production:{n:'01',t:'Creatives',k:'Audiovisual · Digital · Design · Web',d:'Creative production & communication studio: visual content, brand identity, websites and digital strategy.',
  jobs:['Audiovisual','Digital communication','Graphic design & branding','Web design & development','Creative solutions','Creative packages']},
 media:{n:'02',t:'Media',k:'Programmes · Shows · Podcasts',d:'The web media of ICT University: programmes, shows, podcasts, news, events and music.',
  jobs:['Programmes','Shows','Podcasts','News','Events','Music']},
 open:'Open',swipe:'Swipe to open',choose:'Two sides, one media',tap:'Tap a side',hover:'Hover a side',toProduction:'Switch to Creatives',toMedia:'Switch to Media'},
fr:{
 production:{n:'01',t:'Créatifs',k:'Audiovisuel · Digital · Design · Web',d:'Studio de production créative & de communication : contenus visuels, identité de marque, sites web et stratégie digitale.',
  jobs:['Audiovisuel','Communication digitale','Design graphique & branding','Conception web','Solutions créatives','Packs créatifs']},
 media:{n:'02',t:'Média',k:'Programmes · Émissions · Podcasts',d:'Le web média d’ICT University : programmes, émissions, podcasts, actualité, événements et musique.',
  jobs:['Programmes','Émissions','Podcasts','Actualités','Événements','Musique']},
 open:'Ouvrir',swipe:'Glissez pour ouvrir',choose:'Deux faces, un média',tap:'Touchez une face',hover:'Survolez une face',toProduction:'Basculer vers Créatifs',toMedia:'Basculer vers Média'}};

export const touchy=()=>typeof matchMedia!=='undefined'&&matchMedia('(hover:none),(pointer:coarse),(max-width:639px)').matches;/* same test as the horizontal touch layout in tokens.css */
const reduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
export default function Split({lang,slots,cls,head,vids,paused,overlay}:{lang:Lang;slots?:Record<string,Slot>;cls?:string;head?:React.ReactNode;
 vids?:HeroVids;paused?:boolean;overlay?:React.ReactNode}){
const nav=useNavigate(),t=SP[lang],[hot,setHot]=useState<Side|null>(null),refs={production:useRef<HTMLDivElement>(null),media:useRef<HTMLDivElement>(null)};
const sw=useRef<{id:number;x:number;y:number;side:Side;dx:number}|null>(null),row=useRef<HTMLDivElement>(null),[peek,setPeek]=useState('');
const [loaded,setLoaded]=useState<Partial<Record<Side,string>>>({});/* which YouTube id has finished loading in each half */
/* reduced motion is applied after hydration so the first client render matches the server HTML */
const [rm,setRm]=useState(false);useEffect(()=>{if(reduced())setRm(true)},[]);
const ids={production:!paused&&!rm?ytId(vids?.production||''):null,media:!paused&&!rm?ytId(vids?.media||''):null};
/* fade the video in once its frame has loaded — or after 2.5 s at the latest (the photo shows through until then) */
useEffect(()=>{const ts=(['media','production'] as Side[]).filter(s=>ids[s]).map(s=>window.setTimeout(()=>setLoaded(l=>({...l,[s]:ids[s]})),2500));return()=>ts.forEach(clearTimeout)},[ids.media,ids.production]);
const wide:Side=hot==='production'?'production':'media';/* the side that holds the large share right now */
/* first time in view: lean toward Production, then Media, then settle (only while nobody has chosen) */
useEffect(()=>{const el=row.current;if(!el||reduced())return;let ts:number[]=[];
 const io=new IntersectionObserver(([e])=>{if(!e.isIntersecting)return;io.disconnect();
  ts=[window.setTimeout(()=>setPeek('peek-p'),500),window.setTimeout(()=>setPeek("peek-m"),1500),window.setTimeout(()=>setPeek(""),2500)]},{threshold:.6});
 io.observe(el);return()=>{io.disconnect();ts.forEach(clearTimeout)}},[]);
/* the part of the row a half shows right now (both halves cover the whole row; Media left, Production right) */
const shown=(s:Side)=>{const r=row.current!.getBoundingClientRect(),cs=getComputedStyle(row.current!);
 const f=parseFloat(cs.getPropertyValue('--x'))/100||.85;
 return s==='media'?new DOMRect(r.left,r.top,r.width*f,r.height):new DOMRect(r.left+r.width*f,r.top,r.width*(1-f),r.height)};
const open=(s:Side)=>{const el=refs[s].current;if(!el)return;const r=shown(s);setHot(s);wipe(nav,path(s,lang),el,s==='production'?1:-1,r)};
/* swipe: horizontal moves only; the finger drags the panel's text a little, then a 56px swipe opens it */
const down=(s:Side)=>(e:React.PointerEvent)=>{if(e.pointerType==='mouse')return;sw.current={id:e.pointerId,x:e.clientX,y:e.clientY,side:s,dx:0}};
const move=(e:React.PointerEvent)=>{const g=sw.current;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(Math.abs(dy)>Math.abs(dx)*1.2&&Math.abs(dy)>12){sw.current=null;resetDrag(g.side);return}
 g.dx=dx;const inner=refs[g.side].current?.querySelector<HTMLElement>('.sp-in');if(inner)inner.style.transform=`translateX(${Math.max(-60,Math.min(60,dx*.4))}px)`};
const resetDrag=(s:Side)=>{const inner=refs[s].current?.querySelector<HTMLElement>('.sp-in');if(inner)inner.style.transform=''};
const up=(e:React.PointerEvent)=>{const g=sw.current;if(!g||g.id!==e.pointerId)return;sw.current=null;resetDrag(g.side);
 if(Math.abs(g.dx)>56)open(g.side)};
/* touch: tapping the narrow side widens it (so its text and button can be read); tapping the large side does
   nothing except on its "Open" button; the arrow on the divider switches sides. Desktop: a click opens the side. */
const click=(s:Side)=>(e:React.MouseEvent)=>{if((e.target as Element).closest('.sp-open,.sp-toggle'))return;
 if(touchy()){if(s!==wide)setHot(s);return}open(s)};
const flip=()=>{setPeek('');setHot(w=>w==='production'?'media':'production')};
const half=(s:Side)=>{const x=t[s];/* YouTube background on the home screen: muted autoplay + loop; off when paused or motion is reduced */
 const yt=ids[s],ready=!!yt&&loaded[s]===yt,sl=sideSlot(s,slots);
 return(
<div ref={refs[s]} className={'sp-half sp-'+s+(hot===s?' is-hot':'')} onPointerEnter={e=>{if(e.pointerType==='mouse')setHot(s)}}
 onPointerDown={down(s)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={click(s)} data-cursor="open">
<Pic path={sl?.path||SIDE_IMG[s]} thumb={sl?.thumb} cls="sp-img on" loading={s==='media'?undefined:'lazy'} fetchpriority={s==='media'?'high':undefined}/>
{yt&&<div className={'sp-yt'+(ready?' on':'')} aria-hidden="true"><iframe key={yt} src={ytEmbed(yt)} title="" tabIndex={-1} allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" onLoad={()=>setLoaded(l=>({...l,[s]:yt}))}/></div>}<i className="sp-veil"/>
<p className="sp-edge" data-len={x.t.length} aria-hidden="true"><span className="label">{x.n}</span><strong>{[...x.t.toUpperCase()].map((c,k)=><span key={k}>{c}</span>)}</strong></p>
<div className="sp-in"><p className="label sp-k"><span>{x.n}</span> — {x.k}</p>
<h2 className="sp-t">{x.t}</h2>
<p className="sp-d">{x.d}</p>
<div className="sp-more"><ul className="sp-jobs">{x.jobs.map(j=><li key={j} className="label">{j}</li>)}</ul></div>
<a className="sp-open btn line" href={path(s,lang)} onClick={e=>{e.preventDefault();e.stopPropagation();open(s)}}>{t.open} {x.t} <span aria-hidden="true">{s==='production'?'→':'←'}</span></a>
<p className="label sp-hint" aria-hidden="true">{t.swipe} ⇆</p></div></div>)};
return(<section className={'split'+(hot?' hot-'+hot:peek?' '+peek:'')+(cls?' '+cls:'')} onPointerLeave={e=>{if(e.pointerType==='mouse')setHot(null)}}>
{head}
<div className="sp-row" ref={row}>{half('media')}{half('production')}
{overlay&&<div className="sp-over">{overlay}</div>}
<i className="sp-div" aria-hidden="true"/>
<button type="button" className={'sp-toggle '+(wide==='media'?'is-next':'is-prev')} aria-label={wide==='media'?t.toProduction:t.toMedia} onClick={e=>{e.stopPropagation();flip()}}><span className="sp-toggle-a" aria-hidden="true">{wide==='media'?'→':'←'}</span></button></div></section>)}
