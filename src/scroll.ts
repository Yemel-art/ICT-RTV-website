/* Smooth inertia scroll (Lenis) driven by GSAP's ticker, so ScrollTrigger pins and scrubs move in step with it.
   Calm pace: long duration, gentle ease. Reduced motion or touch screens (native scroll, Lenis does not smooth
   touch by default): Lenis is never started. Admin pages keep native scrolling. */
import Lenis from 'lenis';import 'lenis/dist/lenis.css';import gsap from 'gsap';
/* ScrollTrigger is only loaded by the pages that use it (Media, Creatives, Chapters, reveals): the home page
   does not download the plugin nor run its global refresh on load. Those modules hand us ScrollTrigger.update. */
let lenis:Lenis|null=null,stUpdate:(()=>void)|null=null,bound:(()=>void)|null=null;
let wait:null|{mo:MutationObserver;to:number}=null;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const fine=()=>matchMedia('(hover:hover) and (pointer:fine)').matches;
export function bindScrollTriggers(u:()=>void){stUpdate=u;if(lenis&&bound!==u){lenis.on('scroll',u);bound=u}}
function create(){if(lenis||reduced()||!fine()||location.pathname.startsWith('/admin'))return;
lenis=new Lenis({duration:1.5,easing:t=>Math.min(1,1.001-Math.pow(2,-10*t)),wheelMultiplier:.9,touchMultiplier:1.2,autoRaf:false,anchors:true});
if(document.documentElement.classList.contains('intro-on'))lenis.stop();/* the loading intro releases it */
if(stUpdate){lenis.on('scroll',stUpdate);bound=stUpdate}
gsap.ticker.add(t=>lenis?.raf(t*1000));gsap.ticker.lagSmoothing(0)}
export function startScroll(){if(lenis||wait||reduced()||!fine()||location.pathname.startsWith('/admin'))return;
/* First visit: the loading intro covers the page and locks scrolling. Creating Lenis now would read the freshly
   mounted layout (a full synchronous layout) while the intro is playing, so it starts once the intro releases. */
const html=document.documentElement;
if(html.classList.contains('intro-on')){
 const mo=new MutationObserver(()=>{if(html.classList.contains('intro-on'))return;clear();create()});
 const to=window.setTimeout(()=>{clear();create()},7000);
 const clear=()=>{mo.disconnect();window.clearTimeout(to);if(wait?.mo===mo)wait=null};
 wait={mo,to};mo.observe(html,{attributes:true,attributeFilter:['class']});
 return;
}
create()}
export function stopScroll(){if(wait){wait.mo.disconnect();window.clearTimeout(wait.to);wait=null}if(!lenis)return;lenis.destroy();lenis=null;bound=null}
/** Jump (or glide) to a position; works with or without Lenis. */
export function scrollToY(y:number,immediate=true){if(lenis)lenis.scrollTo(y,{immediate,force:true,duration:immediate?0:1.6});else window.scrollTo({top:y,behavior:immediate||reduced()?'auto':'smooth'})}
/** Freeze scrolling (open menus, dialogs) and release it. */
export function lockScroll(on:boolean){if(!lenis)return;on?lenis.stop():lenis.start()}
export const getLenis=()=>lenis;
