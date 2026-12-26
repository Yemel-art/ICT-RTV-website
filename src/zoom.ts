/* Slow zoom on photos under the pointer (Dec 2026, owner's request: "hovering on images should be a slow zoom").
   Mouse only (touch screens keep the Ken Burns drift of src/film.ts). The photo grows 7% inside its frame over ~2s
   and eases back when the pointer leaves. Uses GSAP's scale, which adds to the Ken Burns zoom (CSS `scale`) and to
   any scroll drift GSAP already applies. Frames clip their photo (overflow:hidden in tokens.css).
   Not on: the home hero, the split (it has its own), page heroes, video posters, logos. Reduced motion: off. */
import gsap from 'gsap';
const FRAMES='.sc-img,.nnw-img,.kbw,.thumb,.tile,.side-ph,.cat-img,.show-next-img,.menu-prev,.side-other,.pod-frame:not(.is-vid),.team article,.portrait,.pr-svc-ph,.pr-about-ph,.pr-event-ph,.pr-dhero-ph,.pr-work-ph';
const SKIP='.hero-media img,.sp-img,[data-hero],.vid-poster,img[src*="/brand/"]';
let on=false,off:(()=>void)|null=null;
const imgs=(f:Element)=>Array.from(f.querySelectorAll<HTMLImageElement>('img')).filter(i=>!i.matches(SKIP));
export function startZoom(){if(on||!matchMedia('(hover:hover) and (pointer:fine)').matches||matchMedia('(prefers-reduced-motion:reduce)').matches)return;on=true;
const over=(e:PointerEvent)=>{if(e.pointerType!=='mouse')return;const f=(e.target as Element).closest(FRAMES);if(!f||f.contains(e.relatedTarget as Node))return;
 gsap.to(imgs(f),{scale:1.07,duration:2.2,ease:'expo.out',overwrite:'auto'})};
const out=(e:PointerEvent)=>{if(e.pointerType!=='mouse')return;const f=(e.target as Element).closest(FRAMES);if(!f||f.contains(e.relatedTarget as Node))return;
 gsap.to(imgs(f),{scale:1,duration:1.4,ease:'expo.out',overwrite:'auto'})};
document.addEventListener('pointerover',over);document.addEventListener('pointerout',out);
off=()=>{document.removeEventListener('pointerover',over);document.removeEventListener('pointerout',out)}}
export function stopZoom(){off?.();off=null;on=false}
