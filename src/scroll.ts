/* Smooth inertia scroll (Lenis) driven by GSAP's ticker, so ScrollTrigger pins and scrubs move in step with it.
   Calm pace: long duration, gentle ease. Reduced motion: Lenis is never started, the browser scrolls natively.
   Admin pages keep native scrolling. */
import Lenis from 'lenis';import 'lenis/dist/lenis.css';import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
let lenis:Lenis|null=null;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
/* GUESS: duration 1.5s with an exponential ease-out; nuxcine-like "heavy" glide without feeling slow. */
export function startScroll(){if(lenis||reduced()||location.pathname.startsWith('/admin'))return;
lenis=new Lenis({duration:1.5,easing:t=>Math.min(1,1.001-Math.pow(2,-10*t)),wheelMultiplier:.9,touchMultiplier:1.2,autoRaf:false,anchors:true});
if(document.documentElement.classList.contains('intro-on'))lenis.stop();/* the loading intro releases it */
lenis.on('scroll',ScrollTrigger.update);gsap.ticker.add(t=>lenis?.raf(t*1000));gsap.ticker.lagSmoothing(0)}
export function stopScroll(){if(!lenis)return;lenis.destroy();lenis=null}
/** Jump (or glide) to a position; works with or without Lenis. */
export function scrollToY(y:number,immediate=true){if(lenis)lenis.scrollTo(y,{immediate,force:true,duration:immediate?0:1.6});else window.scrollTo({top:y,behavior:immediate||reduced()?'auto':'smooth'})}
/** Freeze scrolling (open menus, dialogs) and release it. */
export function lockScroll(on:boolean){if(!lenis)return;on?lenis.stop():lenis.start()}
export const getLenis=()=>lenis;
