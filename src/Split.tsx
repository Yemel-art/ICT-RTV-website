/* Production / Media split (Dec 2026, owner's request).
   Since 15 Dec (owner): the split IS the home page's first screen, under the slogan, and each half runs its own
   photo slideshow there. Hovering a side grows it to 80%; the other keeps a thin edge with its name, as in the
   owner's Pinterest reference. Clicking enters the page.
   Two halves, one per side of ICT.RTV. Computers: side by side; hovering one widens it (80 / 20) and the
   composition slides toward the other side; its list of jobs rises in. Both halves cover the whole row and are cut
   with clip-path (only repaints, never relayout, so it stays smooth). A cue sits on the divider ("Hover a side"),
   and the first time the split comes into view it leans once toward each side, to show it moves. Clicking grows the half to the full screen
   and it carries into its own page (wipe() in src/transition.ts).
   Phones and tablets (no hover): stacked, Production on top, Media below. A tap widens a half; a sideways swipe on
   a half (or its "Open" button) opens it. The vertical page scroll is never blocked (touch-action: pan-y).
   Photos: admin > Photos du site > Production / Média; placeholders until then. */
import {useEffect,useRef,useState} from 'react';import {useNavigate} from 'react-router-dom';
import type {Lang} from './i18n/routes';import {path} from './i18n/routes';import type {Slot} from './slots';import {wipe} from './transition';
export type Side='production'|'media';
export const SIDE_IMG:Record<Side,string>={production:'/placeholders/split-production.jpg',media:'/placeholders/split-media.jpg'};
export const sideImg=(s:Side,slots?:Record<string,Slot>)=>slots?.['split.'+s]?.path||SIDE_IMG[s];
/* DRAFT copy (French to review) */
export const SP={en:{
 production:{n:'01',t:'Production',k:'Events · Photo · Video · Live',d:'We film and photograph your weddings, birthdays, meetings, conferences and concerts, and stream them live.',
  jobs:['Weddings','Birthdays','Meetings','Conferences','Concerts','Live streaming','Albums & prints']},
 media:{n:'02',t:'Media',k:'Radio · TV · Podcasts',d:'Everything the station makes: radio on air, our TV shows, podcasts, campus news, events and music.',
  jobs:['Radio','TV & shows','Podcasts','News','Events','Music']},
 open:'Open',swipe:'Swipe to open',choose:'Two sides, one station',tap:'Tap a side',hover:'Hover a side'},
fr:{
 production:{n:'01',t:'Production',k:'Événements · Photo · Vidéo · Direct',d:'Nous filmons et photographions vos mariages, anniversaires, réunions, conférences et concerts, et les diffusons en direct.',
  jobs:['Mariages','Anniversaires','Réunions','Conférences','Concerts','Direct','Albums & tirages']},
 media:{n:'02',t:'Média',k:'Radio · TV · Podcasts',d:'Tout ce que fait la station : la radio en direct, nos émissions, les podcasts, l’actualité du campus, les événements et la musique.',
  jobs:['Radio','TV & émissions','Podcasts','Actualités','Événements','Musique']},
 open:'Ouvrir',swipe:'Glissez pour ouvrir',choose:'Deux faces, une station',tap:'Touchez une face',hover:'Survolez une face'}};

const touchy=()=>matchMedia('(hover:none),(pointer:coarse),(max-width:639px)').matches;/* same test as the stacked layout in tokens.css */

const HOLD=5500;/* owner: 5-6 s per photo; the two halves change in turn, half a beat apart */
export default function Split({lang,slots,cls,head,slides,overlay,still,paused}:{lang:Lang;slots?:Record<string,Slot>;cls?:string;head?:React.ReactNode;
 slides?:Record<Side,string[]>;overlay?:React.ReactNode;still?:boolean;paused?:boolean}){
const nav=useNavigate(),t=SP[lang],[hot,setHot]=useState<Side|null>(null),refs={production:useRef<HTMLDivElement>(null),media:useRef<HTMLDivElement>(null)};
const sw=useRef<{id:number;x:number;y:number;side:Side;dx:number}|null>(null),row=useRef<HTMLDivElement>(null),[peek,setPeek]=useState('');
const [idx,setIdx]=useState({production:0,media:0}),[seen,setSeen]=useState(true);
const pics=(sd:Side)=>slides?.[sd]?.length?slides[sd]:[sideImg(sd,slots)];
useEffect(()=>{const el=row.current;if(!el||!slides)return;const io=new IntersectionObserver(([e])=>setSeen(e.isIntersecting),{threshold:.05});io.observe(el);return()=>io.disconnect()},[!!slides]);
useEffect(()=>{if(!slides||still||paused||!seen||matchMedia('(prefers-reduced-motion:reduce)').matches)return;let turn:Side='production';
 const id=window.setInterval(()=>{const sd=turn;turn=sd==='production'?'media':'production';if(document.hidden)return;
  setIdx(v=>({...v,[sd]:(v[sd]+1)%pics(sd).length}))},HOLD/2);return()=>clearInterval(id)},[slides,still,paused,seen]);
/* first time in view: lean toward Production, then Media, then settle (only while nobody has chosen) */
useEffect(()=>{const el=row.current;if(!el||still||matchMedia('(prefers-reduced-motion:reduce)').matches)return;let ts:number[]=[];
 const io=new IntersectionObserver(([e])=>{if(!e.isIntersecting)return;io.disconnect();
  ts=[window.setTimeout(()=>setPeek('peek-p'),500),window.setTimeout(()=>setPeek("peek-m"),1500),window.setTimeout(()=>setPeek(""),2500)]},{threshold:.6});
 io.observe(el);return()=>{io.disconnect();ts.forEach(clearTimeout)}},[]);
/* the part of the row a half shows right now (both halves cover the whole row) */
const shown=(s:Side)=>{const r=row.current!.getBoundingClientRect(),cs=getComputedStyle(row.current!),st=touchy();
 const f=parseFloat(cs.getPropertyValue(st?'--y':'--x'))/100||.5;
 if(st)return s==='production'?new DOMRect(r.left,r.top,r.width,r.height*f):new DOMRect(r.left,r.top+r.height*f,r.width,r.height*(1-f));
 return s==='production'?new DOMRect(r.left,r.top,r.width*f,r.height):new DOMRect(r.left+r.width*f,r.top,r.width*(1-f),r.height)};
const open=(s:Side)=>{const el=refs[s].current;if(!el)return;const r=shown(s);setHot(s);wipe(nav,path(s,lang),el,s==='production'?1:-1,r)};
/* swipe: horizontal moves only; the finger drags the panel's text a little, then a 56px swipe opens it */
const down=(s:Side)=>(e:React.PointerEvent)=>{if(e.pointerType==='mouse')return;sw.current={id:e.pointerId,x:e.clientX,y:e.clientY,side:s,dx:0}};
const move=(e:React.PointerEvent)=>{const g=sw.current;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(Math.abs(dy)>Math.abs(dx)*1.2&&Math.abs(dy)>12){sw.current=null;resetDrag(g.side);return}
 g.dx=dx;const inner=refs[g.side].current?.querySelector<HTMLElement>('.sp-in');if(inner)inner.style.transform=`translateX(${Math.max(-60,Math.min(60,dx*.4))}px)`};
const resetDrag=(s:Side)=>{const inner=refs[s].current?.querySelector<HTMLElement>('.sp-in');if(inner)inner.style.transform=''};
const up=(e:React.PointerEvent)=>{const g=sw.current;if(!g||g.id!==e.pointerId)return;sw.current=null;resetDrag(g.side);
 if(Math.abs(g.dx)>56)open(g.side)};
/* click / tap: a touch tap on a closed half widens it first; a second tap (or a mouse click) opens it */
const click=(s:Side)=>(e:React.MouseEvent)=>{if((e.target as Element).closest('.sp-open'))return;
 if(touchy()&&hot!==s){setHot(s);return}open(s)};
const half=(s:Side)=>{const x=t[s];return(
<div ref={refs[s]} className={'sp-half sp-'+s+(hot===s?' is-hot':'')} onPointerEnter={e=>{if(e.pointerType==='mouse')setHot(s)}}
 onPointerDown={down(s)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={click(s)} data-cursor="open">
{pics(s).map((src,k)=><img key={src+k} className={'sp-img'+(k===idx[s]%pics(s).length?' on':'')} src={src} alt="" loading={k?'lazy':undefined} draggable={false}/>)}<i className="sp-veil"/>
<p className="sp-edge" aria-hidden="true"><span className="label">{x.n}</span><strong>{x.t}</strong></p>
<div className="sp-in"><p className="label sp-k"><span>{x.n}</span> — {x.k}</p>
<h2 className="sp-t">{x.t}</h2>
<div className="sp-more"><p className="sp-d">{x.d}</p><ul className="sp-jobs">{x.jobs.map(j=><li key={j} className="label">{j}</li>)}</ul></div>
<a className="sp-open btn line" href={path(s,lang)} onClick={e=>{e.preventDefault();e.stopPropagation();open(s)}}>{t.open} {x.t} <span aria-hidden="true">{s==='production'?'→':'←'}</span></a>
<p className="label sp-hint" aria-hidden="true">{t.swipe} ⇆</p></div></div>)};
return(<section className={'split'+(hot?' hot-'+hot:peek?' '+peek:'')+(cls?' '+cls:'')} onPointerLeave={e=>{if(e.pointerType==='mouse')setHot(null)}}>
{head}
<div className="sp-row" ref={row}>{half('production')}{half('media')}
{overlay&&<div className="sp-over">{overlay}</div>}
<i className="sp-div" aria-hidden="true"/><p className="label sp-cue" aria-hidden="true"><i/>{touchy()?t.tap:t.hover}</p></div></section>)}
