/* Custom cursor (Dec 2026), desktop only. Since 15 Dec: the logo's violet dot (its gradient #7C02D6 → #A328FD, the
   only place besides the logo where the gradient lives) with a soft trail that fades behind it as it moves
   (drawn on a canvas, flat violet, no glow). Before: a small chalk dot that follows the pointer with a soft lag (like a camera
   catching up), grows into a ring over links and buttons, and into a chalk disc with a word over things you can
   play, open or drag. Labels come from data-cursor="play|open|drag|view" or are guessed from the element (see pick()).
   Not started on touch screens, without a fine pointer, under prefers-reduced-motion, or on /admin.
   The native cursor is hidden only while this one runs; form fields keep the normal text cursor. */
import gsap from 'gsap';
type Key='play'|'open'|'drag'|'view';
const WORDS:Record<'en'|'fr',Record<Key,string>>={en:{play:'Play',open:'Open',drag:'Drag',view:'View'},fr:{play:'Lire',open:'Ouvrir',drag:'Glisser',view:'Voir'}};/* French: DRAFT */
let on=false,off:(()=>void)|null=null;

/** What the cursor should become over this element: a label, a ring ('link'), hidden, or the plain dot (''). */
function pick(t:Element|null):Key|'link'|'hide'|''{if(!t)return '';
if(t.closest('input,textarea,select,[contenteditable],iframe,video[controls]'))return 'hide';
const d=t.closest<HTMLElement>('[data-cursor]');if(d)return (d.dataset.cursor||'') as Key|'';
if(t.closest('.thumb:not(:disabled),.pod-link'))return 'play';
if(t.closest('.ch-moments .mq'))return 'drag';
const a=t.closest('a');
if(a&&(a.querySelector('img,[data-morph],.ph,.ph-tile')||a.matches('.show-next-a')))return 'open';
/* a card photo outside its link: clicking it opens the card's page (see cardClicks) */
if(!a&&t.closest('[data-morph]')&&t.closest('[data-card],article')?.querySelector('a[href]'))return 'open';
if(t.closest('a,button,summary,label,[role=button]'))return 'link';
return ''}

/** Clicking a card's photo follows the card's own link (mouse only; the title link stays the keyboard route). */
function cardClicks(e:MouseEvent){const t=e.target as Element;if(e.button!==0||t.closest('a,button'))return;
const m=t.closest('[data-morph]');if(!m)return;const a=m.closest('[data-card],article')?.querySelector<HTMLAnchorElement>('a[href]');if(a)a.click()}

export function startCursor(){
if(on||location.pathname.startsWith('/admin')||!matchMedia('(hover:hover) and (pointer:fine)').matches||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
on=true;const el=document.createElement('div');el.id='cur';el.className='is-gone';/* hidden until the pointer first moves */el.setAttribute('aria-hidden','true');el.innerHTML='<i class="cur-b"></i><span class="cur-t label"></span>';
document.body.appendChild(el);document.documentElement.classList.add('has-cur');
/* the trail: the last ~22 positions of the dot, drawn as shrinking, fading violet discs */
const cv=document.createElement('canvas');cv.id='cur-trail';cv.setAttribute('aria-hidden','true');document.body.appendChild(cv);
const cx=cv.getContext('2d')!;let dpr=1;const size=()=>{dpr=Math.min(2,devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr};size();addEventListener('resize',size);
const pts:{x:number;y:number;t:number}[]=[];const LIFE=420;/* ms a trail point lives. GUESS: long enough to read as a comet, short enough to stay calm */
const draw=()=>{const now=performance.now(),px=Number(gsap.getProperty(el,'x')),py=Number(gsap.getProperty(el,'y'));
 const last=pts[pts.length-1];if(!el.classList.contains('is-gone')&&(!last||Math.hypot(px-last.x,py-last.y)>1.5))pts.push({x:px,y:py,t:now});
 while(pts.length&&now-pts[0].t>LIFE)pts.shift();
 cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,innerWidth,innerHeight);if(!pts.length)return;
 const plain=!el.classList.contains('is-label')&&!el.classList.contains('is-hide');
 for(let k=0;k<pts.length;k++){const p=pts[k],a=1-(now-p.t)/LIFE;if(a<=0)continue;
  cx.beginPath();cx.arc(p.x,p.y,Math.max(.5,6*a*(plain?1:.6)),0,Math.PI*2);cx.fillStyle=`rgba(${Math.round(124+39*a)},${Math.round(2+38*a)},${Math.round(214+39*a)},${(a*a*.55).toFixed(3)})`;cx.fill()}};
gsap.ticker.add(draw);document.addEventListener('click',cardClicks);
const txt=el.querySelector('.cur-t') as HTMLElement;
/* GUESS: .55s expo.out lag, calm but not sluggish */
const x=gsap.quickTo(el,'x',{duration:.55,ease:'expo.out'}),y=gsap.quickTo(el,'y',{duration:.55,ease:'expo.out'});
let first=true,state='',lx=-1,ly=-1,raf=0;
const LB=['play','open','drag','view'];
const set=(s:string)=>{if(s===state)return;state=s;el.classList.remove('is-label','is-link','is-hide');if(s)el.classList.add('is-'+(LB.includes(s)?'label':s));
 if(LB.includes(s)){const lang=document.documentElement.lang==='fr'?'fr':'en';txt.textContent=WORDS[lang][s as Key]}};
const move=(e:PointerEvent)=>{if(e.pointerType!=='mouse')return;
 if(first){gsap.set(el,{x:e.clientX,y:e.clientY});first=false}lx=e.clientX;ly=e.clientY;x(lx);y(ly);
 el.classList.remove('is-gone');set(pick(e.target as Element))};
/* the page moves under a still pointer (scroll, page change): read what is under it again, once per frame */
const again=()=>{if(raf||lx<0)return;raf=requestAnimationFrame(()=>{raf=0;set(pick(document.elementFromPoint(lx,ly)))})},late=()=>setTimeout(again,1200);
const gone=()=>el.classList.add('is-gone'),down=()=>el.classList.add('is-down'),up=()=>el.classList.remove('is-down'),reset=()=>set('');
addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',gone);addEventListener('blur',gone);
addEventListener('pointerdown',down);addEventListener('pointerup',up);addEventListener('scroll',again,{passive:true});document.addEventListener('click',late);addEventListener('popstate',reset);/* back/forward: drop any label until the next move */
off=()=>{gsap.ticker.remove(draw);removeEventListener('resize',size);cv.remove();removeEventListener('pointermove',move);document.removeEventListener('pointerleave',gone);removeEventListener('blur',gone);
 removeEventListener('pointerdown',down);removeEventListener('pointerup',up);removeEventListener('popstate',reset);removeEventListener('scroll',again);document.removeEventListener('click',late);document.removeEventListener('click',cardClicks)}}

export function stopCursor(){/* admin: hand the normal cursor back */
if(!on)return;on=false;off?.();off=null;document.getElementById('cur')?.remove();document.documentElement.classList.remove('has-cur')}
