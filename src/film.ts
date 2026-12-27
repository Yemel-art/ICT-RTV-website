/* "Stills that feel like footage" (Dec 2026).
   1. Ken Burns: large photos zoom in very slowly (scale 1 → 1.09 over ~24s, then back), each with its own start point
      so they never move in sync. Only photos on screen move. Uses the CSS `scale` property, so it adds to any
      GSAP transform already on the photo (scroll drifts, parallax). The film grain itself is pure CSS (tokens.css).
   2. Tone: the page background eases between Night and deep, flat violet tones chapter by chapter (home, show pages).
   prefers-reduced-motion: no zoom, and the background stays Night. */
import gsap from 'gsap';
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Photos that get the slow zoom. Each sits in a frame that clips it (overflow:hidden). */
const KB='.hero-media img,.sc-img img,.pod-frame img,.mq .tile img,.radio-img img,.nnw-img img,.kbw img,.thumb img';
let io:IntersectionObserver|null=null,mo:MutationObserver|null=null;
function take(root:ParentNode){root.querySelectorAll<HTMLImageElement>(KB).forEach(im=>{if(im.classList.contains('kb'))return;
 im.classList.add('kb');im.style.animationDelay=im.hasAttribute('data-hero')?'0s':(im.closest('.hero-media')?'0s,':'')+`-${(Math.random()*20).toFixed(1)}s`;/* a page's own hero starts from scale 1, so the morph lands cleanly */io!.observe(im)})}
export function startFilm(){if(io||reduced())return;
io=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('kb-on',e.isIntersecting)),{rootMargin:'10% 0px'});
take(document);mo=new MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(n=>{if(n instanceof Element){if(n.matches(KB))take(n.parentElement||document);else take(n)}})});
mo.observe(document.body,{childList:true,subtree:true})}
export function stopFilm(){io?.disconnect();mo?.disconnect();io=mo=null}

/* Tones. GUESS: deep violets mixed from ICT Violet #7833D8 into Night (roughly 8-14%), flat, no gradients. */
export const TONE={night:'#0C0C0E',violet:'#150D22',violetDeep:'#1A0F2C',plum:'#120C1B',red:'#1E0B0C',rose:'#200C18'};
/** Ease the page background to a tone (1.2s). Skipped when the page already targets that tone
    (the initial Night tint is in CSS): avoids a GSAP tween and a full style read on first paint. */
let toneTarget:string=TONE.night;
export function setTone(c:string,dur=1.2){const r=document.documentElement;if(reduced()){toneTarget=c;r.style.setProperty('--tone',TONE.night);return}
if(c===toneTarget)return;toneTarget=c;
gsap.to(r,{'--tone':c,duration:dur,ease:'power2.out',overwrite:'auto'})}
/** The tone that goes with a show's accent colour (Angle Mort red, YAHBAD rose, otherwise violet). */
export const showTone=(accent:string)=>/E10600/i.test(accent)?TONE.red:/FF3D8B/i.test(accent)?TONE.rose:TONE.violetDeep;
