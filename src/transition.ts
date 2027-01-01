/* Page transitions (Dec 2026).
   1. Curtain: a flat ICT Violet panel unrolls left→right (the brand's "violet block" device at page scale),
      carries the destination name, the route changes underneath, then the panel leaves to the right
      and the new page title rises out of its own baseline.
   2. Morph: a news/event/show thumbnail grows into the next page's hero image (View Transitions API).
      Browsers without View Transitions get the curtain instead.
   Back/forward: no curtain (the browser owns that gesture), only the title rise.
   prefers-reduced-motion: plain route change, no movement at all. */
import gsap from 'gsap';import {flushSync} from 'react-dom';
import {resolve} from './i18n/routes';import {scrollToY} from './scroll';import {NAV} from './i18n/messages';import {construct} from './lines';import {svcById,pick} from './data/production';
type Nav=(to:string)=>void;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
/* Durations (Better Motion, Jan 2027): entry .6s, exit 80% of entry. expo.inOut on the curtain so it starts softly. */
const IN=.6,OUT=IN*.8;
let busy=false,target='',own=false;
/** true while a route change was started by go(); App uses it to skip its own back/forward animation */
export const ownNav=()=>{const o=own;own=false;return o};

function curtainEl(){let c=document.getElementById('curtain') as HTMLDivElement|null;if(c)return c;
c=document.createElement('div');c.id='curtain';c.setAttribute('aria-hidden','true');
c.innerHTML='<p class="curtain-t"><span></span><i class="dot"></i></p><p class="curtain-k label">ICT.RTV</p>';document.body.appendChild(c);return c}
function labelFor(to:string){const r=resolve(to.split(/[?#]/)[0]);if(!r)return '';if(r.key==='home')return 'ICT.RTV';if(r.key==='production'&&r.rest){const s=svcById(r.rest);if(s)return pick(s.title,r.lang)}return r.rest?'':NAV[r.lang][r.key]}
function waitFor(sel:string,ms:number){return new Promise<Element|null>(ok=>{const t0=performance.now();
const f=()=>{const e=document.querySelector(sel);if(e||performance.now()-t0>ms)return ok(e);setTimeout(f,16)};f()})}/* setTimeout, not rAF: frames are paused inside a view transition */

/** New page title rises out of a mask at its baseline; the next few blocks follow softly. */
export function riseTitle(){const h=document.querySelector<HTMLElement>('#main h1');construct(h);/* its guides, measured before it moves */if(reduced()||!h||h.classList.contains('sr'))return;
gsap.fromTo(h,{yPercent:100,clipPath:'inset(0% 0% 100% 0%)'},{yPercent:0,clipPath:'inset(0% 0% 0% 0%)',duration:.65,ease:'expo.out',clearProps:'transform,clipPath'});
const after=[...(h.closest('#main')?.querySelectorAll<HTMLElement>(':scope > :not(h1)')??[])].filter(e=>e.getBoundingClientRect().top<innerHeight).slice(0,4);
if(after.length)gsap.fromTo(after,{y:20,opacity:0},{y:0,opacity:1,duration:.55,ease:'expo.out',delay:.1,stagger:.045,clearProps:'transform,opacity'})}

function land(nav:Nav,to:string){own=true;flushSync(()=>nav(to));scrollToY(0)}

function curtain(nav:Nav,to:string){busy=true;target=to;const c=curtainEl(),t=c.querySelector('.curtain-t') as HTMLElement;
(t.firstChild as HTMLElement).textContent=labelFor(to);document.documentElement.classList.add('in-transit');
gsap.timeline()
.set(c,{display:'flex',clipPath:'inset(0% 100% 0% 0%)'}).set(t,{yPercent:110})
.to(c,{clipPath:'inset(0% 0% 0% 0%)',duration:IN,ease:'expo.inOut'})
.to(t,{yPercent:0,duration:IN*.8,ease:'expo.out'},'-=.35')
.add(async()=>{land(nav,target);await waitFor('#main h1',800);/* detail pages load their content first */
 document.documentElement.classList.remove('in-transit');
 gsap.timeline({onComplete:()=>{gsap.set(c,{display:'none'});busy=false}})
 .to(t,{yPercent:-110,duration:OUT,ease:'expo.in'})
 .to(c,{clipPath:'inset(0% 0% 0% 100%)',duration:OUT+.15,ease:'expo.inOut'},'-=.12')
 .add(riseTitle,'-=.3')},'+=.12')}

function morph(nav:Nav,to:string,src:HTMLElement){busy=true;src.getAnimations?.().forEach(a=>a.cancel());/* stop the Ken Burns zoom so the snapshot matches its frame */src.style.viewTransitionName='hero';
const vt=(document as any).startViewTransition(async()=>{land(nav,to);src.style.viewTransitionName='';/* the old snapshot is taken; the same DOM node may survive the route change */await waitFor('#main h1',800);
 const h=document.querySelector<HTMLElement>('[data-hero]');if(h)h.style.viewTransitionName='hero';riseTitle()});
vt.finished.finally(()=>{document.querySelectorAll<HTMLElement>('[data-hero]').forEach(h=>h.style.viewTransitionName='');busy=false})}

/** Navigate with an intentional transition. morph = the element (thumbnail) that should grow into the next hero. */
export function go(nav:Nav,to:string,morphFrom?:HTMLElement|null){
if(to===location.pathname+location.search){scrollToY(0,false);return}
if(busy){target=to;return}/* a click during a curtain just changes where it lands */
if(reduced()){land(nav,to);return}
if(morphFrom&&(document as any).startViewTransition)return morph(nav,to,morphFrom);
curtain(nav,to)}

/** Split transition (Production / Media, Dec 2026): the chosen half of the split grows from where it sits to the whole
    screen, the route changes underneath, then the panel slides away in the direction of travel (Production, the left
    or top half, leaves to the right; Media leaves to the left) and the new page's title rises.
    The panel is a copy of the half the visitor chose, so its photo and title carry straight into the next page. */
export function wipe(nav:Nav,to:string,from:HTMLElement,dir:1|-1,rect?:DOMRect){
if(busy)return;if(reduced()){land(nav,to);return}
busy=true;const r=rect||from.getBoundingClientRect(),W=innerWidth,H=innerHeight;
const o=document.createElement('div');o.id='wipe';o.setAttribute('aria-hidden','true');
const c=from.cloneNode(true) as HTMLElement;c.removeAttribute('id');c.classList.add('is-wipe');c.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));c.removeAttribute('data-cursor');
c.querySelectorAll('iframe,.sp-yt').forEach(e=>e.remove());/* a YouTube background would restart in the copy: its photo underneath carries the wipe instead */
o.appendChild(c);document.body.appendChild(o);document.documentElement.classList.add('in-transit');
gsap.set(c,{position:'absolute',left:r.left,top:r.top,width:r.width,height:r.height,margin:0});
gsap.timeline()
.to(c,{left:0,top:0,width:W,height:H,duration:.95,ease:'expo.inOut'})
.fromTo(c.querySelectorAll('.sp-more,.sp-open'),{opacity:1},{opacity:0,duration:.3},0)
.add(async()=>{land(nav,to);await waitFor('#main h1',800);document.documentElement.classList.remove('in-transit');
 gsap.timeline({onComplete:()=>{o.remove();busy=false}})
 .to(o,{xPercent:100*dir,duration:OUT+.35,ease:'expo.inOut'})
 .add(riseTitle,'-=.45')},'+=.08')}
