/* Loading intro (Dec 2026). Since 15 Dec it opens with the brand's construction lines: 2px lines cross the whole
   frame along the logo's own guides (the cap line and baseline of "ICT." and of "RTV", the left edge, the axis of
   the dot), then "ICT" slides in along its baseline from the left, "RTV" from the right, and the dot drops down its
   axis onto the baseline. The lines settle to 15% and leave with the panel.
   Before that: on the first page of a visit, the ICT.RTV logo assembles on Night, then the slogan appears,
   then the whole panel lifts upwards and the page title rises. About 3.4s; a click or a key skips to the lift.
   The logo is the supplied file (public/brand/logo-block.png), never redrawn or recoloured: three copies of it are
   cut with clip-paths ("ICT" without its dot, "RTV", and the dot) and slide into place.
   Not shown again in the same browser session, on /admin, or under prefers-reduced-motion. */
import gsap from 'gsap';import {SLOGAN} from './i18n/messages';import {riseTitle} from './transition';import {lockScroll} from './scroll';
const KEY='ictIntro';
/* Cuts, in % of logo-block.png (468×318): the dot is at x 306-341, y 114-149; "ICT" ends at y 149, "RTV" starts at y 169. */
const TOP='polygon(0 0,100% 0,100% 50%,0 50%,0 34.6%,64.5% 34.6%,64.5% 48.1%,73.7% 48.1%,73.7% 34.6%,0 34.6%)';/* top half minus a square round the dot */
const BOT='inset(50% 0 0 0)',DOT='inset(34.6% 26.3% 51.9% 64.5%)';

export function shouldIntro(){try{return !location.pathname.startsWith('/admin')&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&sessionStorage.getItem(KEY)!=='1'}catch{return false}}

export function runIntro(){if(!shouldIntro())return;try{sessionStorage.setItem(KEY,'1')}catch{}
const root=document.documentElement;root.classList.add('intro-on');
const el=document.createElement('div');el.id='intro';el.setAttribute('aria-hidden','true');
const img=(c:string,clip:string)=>`<img src="/brand/logo-block.png" alt="" class="${c}" style="clip-path:${clip}" draggable="false">`;
/* guides, in % of logo-block.png (468x318): letters x 20.9%; ICT y 17.3-46.9%; RTV y 53.1-82.7%; dot axis x 69.1% */
const H=[17.3,46.9,53.1,82.7].map((y,k)=>`<i class="il-h" style="top:${y}%;transform-origin:${k%2?'100%':'0'} 50%"></i>`).join('');
const V=[20.9,69.1].map(x=>`<i class="il-v" style="left:${x}%"></i>`).join('');
el.innerHTML=`<div class="intro-logo"><span class="il-lines">${H}${V}</span>${img('il-a',TOP)}${img('il-b',BOT)}${img('il-c',DOT)}</div>
<p class="intro-s"><span class="intro-l"><span>${SLOGAN.fr}</span></span><span class="block intro-b">${SLOGAN.en}</span></p>
<p class="label intro-k">ICT University · Radio &amp; TV</p>`;
document.body.appendChild(el);
const q=gsap.utils.selector(el);
gsap.set(q('.il-a'),{x:()=>-innerWidth*.45,opacity:0});gsap.set(q('.il-b'),{x:()=>innerWidth*.45,opacity:0});gsap.set(q('.il-c'),{y:()=>-innerHeight*.5,opacity:0});
gsap.set(q('.il-h'),{scaleX:0});gsap.set(q('.il-v'),{scaleY:0});
gsap.set(q('.intro-l>span'),{yPercent:110});gsap.set(q('.intro-b'),{clipPath:'inset(0 100% 0 0)'});gsap.set(q('.intro-k'),{opacity:0});
let done=false;
const finish=()=>{if(done)return;done=true;removeEventListener('pointerdown',skip);removeEventListener('keydown',skip);
 gsap.timeline({onComplete:()=>{el.remove();root.classList.remove('intro-on');lockScroll(false)}})
 .to(q('.intro-logo,.intro-s,.intro-k'),{y:-40,opacity:0,duration:.6,ease:'expo.in',stagger:.04})
 .to(el,{clipPath:'inset(0% 0% 100% 0%)',duration:.95,ease:'expo.inOut'},'-=.25')
 .add(()=>{root.classList.remove('intro-on');riseTitle()},'-=.45')};
const skip=()=>{tl.kill();finish()};
/* GUESS on timings: lines ~1.2s, letters 1.1s, dot .8s, slogan 1s, hold .6s, lift ~1.2s (about 4.2s; a click skips) */
const tl=gsap.timeline({paused:true,onComplete:finish})
 .to(q('.il-h'),{scaleX:1,duration:.9,ease:'expo.inOut',stagger:.07})
 .to(q('.il-v'),{scaleY:1,duration:.9,ease:'expo.inOut',stagger:.07},'<.15')
 .to(q('.il-a'),{x:0,opacity:1,duration:1.1,ease:'expo.out'},'-=.35')
 .to(q('.il-b'),{x:0,opacity:1,duration:1.1,ease:'expo.out'},'<.08')
 .to(q('.il-c'),{y:0,opacity:1,duration:.8,ease:'expo.out'},'-=.6')
 .to(q('.il-lines'),{opacity:.35,duration:.8},'-=.3')
 .to(q('.intro-l>span'),{yPercent:0,duration:1,ease:'expo.out'},'-=.3')
 .to(q('.intro-b'),{clipPath:'inset(0 0% 0 0)',duration:.9,ease:'expo.out'},'-=.7')
 .to(q('.intro-k'),{opacity:1,duration:.6},'-=.6')
 .to({},{duration:.6});
addEventListener('pointerdown',skip);addEventListener('keydown',skip);
/* start once the logo is decoded (it is tiny), at most 1s later */
const first=el.querySelector('img')!;Promise.race([first.decode().catch(()=>{}),new Promise(r=>setTimeout(r,1000))]).then(()=>tl.play())}
