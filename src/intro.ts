/* Loading intro (Dec 2026, v3: the brand's logo film, up to 2 s, then the violet dot opens the site).
   On Night with the brand's dot grid: a violet dash shoots into a diagonal beam; the logo's construction lines
   (cap/baseline guides, verticals, V diagonals, circles round the O, the R bowl and the dot) draw; a white beam
   writes "ICT" then "RTV" while the dot's violet arc sweeps round its ring and the dot fills; the violet dot then
   grows until it covers the screen, and the panel lifts to reveal the page (title rises).
   Like the film, the whole stage starts tilted (camera roll) and slowly levels out as the logo assembles, and the
   stage is shaken by light tremors while the beam writes and by a stronger tremor as the dot fills.
   The logo is the owner's official transparent artwork (public/brand/logo-principal.png, 990×706), never redrawn
   or recoloured: three copies of it are cut with clip-paths ("ICT" without its dot, "RTV", the dot), each row is
   revealed by a diagonal mask, and the growing dot uses the dot's own violet gradient (#8309DD -> #9E23F8).
   About 4.7s; a click or a key jumps to the expansion. Not shown again in the same browser session, on /admin,
   or under prefers-reduced-motion. */
import gsap from 'gsap';import {riseTitle} from './transition';import {lockScroll} from './scroll';
const KEY='ictIntro';
/* Cuts, in % of logo-principal.png (990×706): "ICT" sits at y 0-311, "RTV" at y 395-705, the dot at x 701-838,
   y 173-310 (free of the lettering, above the bottom row). */
const TOP='polygon(0 0,100% 0,100% 24.5%,70.81% 24.5%,70.81% 44.05%,0 44.05%)';/* top row minus the dot */
const BOT='inset(55.95% 0 0 0)',DOT='inset(24.5% 15.25% 55.95% 70.81%)';
/* dot centre and diameter as fractions of the logo box (circle r=69 at (770,242) in 990×706) */
const DX=770/990,DY=242/706,DD=138/990;
/* guides, in the 1440×900 stage frame (the logo box is 446.4×318.3 centred on 720,450): [class, x1, y1, x2, y2].
   Every line is lengthened by EXT beyond the frame so the tilted stage still fills the screen while it levels out. */
const GUIDES:[string,number,number,number,number][]=[
 ['gD1',286.2,0,851.7,900],/* V diagonals: top-left, top-centre, top-right -> crossing under the logo */
 ['gD2',548.6,0,1062.9,900],
 ['gD3',1158.6,0,679.5,900],
 ['gH1',0,300.7,1440,281.3],/* cap line of ICT, its baseline, cap line of RTV, its baseline */
 ['gH2',0,440.7,1440,421.3],
 ['gH3',0,478.6,1440,459.2],
 ['gH4',0,618.2,1440,598.8],
 ['gVa',491.2,0,503.8,900],/* left edge of the I */
 ['gVb',682.4,0,695.0,900],/* between C and T */
 ['gVc',837.4,0,850.0,900],/* axis of the dot */
];
const EXT=440;
const LINES=GUIDES.map(([c,x1,y1,x2,y2])=>{const L=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/L,uy=(y2-y1)/L;return `<line class="${c}" x1="${(x1-ux*EXT).toFixed(1)}" y1="${(y1-uy*EXT).toFixed(1)}" x2="${(x2+ux*EXT).toFixed(1)}" y2="${(y2+uy*EXT).toFixed(1)}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>`}).join('');
/* circles in logo-principal.png coordinates (990×706): round the O, round the bowl of the R, and two round the dot;
   the violet arc is a fixed 27% segment of the outer dot circle that sweeps clockwise and settles lower-right */
const RINGS=`<svg class="intro-rings" viewBox="0 0 990 706" aria-hidden="true">
<defs><linearGradient id="il-arcg" x1="930" y1="225" x2="752" y2="405" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#7C02D6"/><stop offset=".55" stop-color="#A328FD"/><stop offset="1" stop-color="#C29BFF"/></linearGradient></defs>
<circle class="il-rdi" cx="770" cy="242" r="135" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>
<circle class="il-rdo" cx="770" cy="242" r="162" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>
<circle class="il-ro" cx="270" cy="156" r="190" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>
<circle class="il-ro2" cx="108" cy="493" r="164" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>
<circle class="il-arc" cx="770" cy="242" r="162" pathLength="1" stroke-dasharray=".27 1" stroke-dashoffset="0"/>
</svg>`;

export function shouldIntro(){try{return !location.pathname.startsWith('/admin')&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&sessionStorage.getItem(KEY)!=='1'}catch{return false}}

export function runIntro(){if(!shouldIntro())return;try{sessionStorage.setItem(KEY,'1')}catch{}
const root=document.documentElement;root.classList.add('intro-on');
const el=document.createElement('div');el.id='intro';el.setAttribute('aria-hidden','true');
const im=(c:string,clip:string)=>`<img src="/brand/logo-principal.png" alt="" class="${c}" style="clip-path:${clip}" draggable="false">`;
el.innerHTML=`<div class="intro-glow"></div>
<div class="intro-stage"><div class="intro-jolt">
<svg class="intro-guides" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${LINES}</svg>
<span class="intro-axis" aria-hidden="true"><i class="il-slash"></i><i class="il-dash"></i></span>
<div class="intro-logo">${RINGS}${im('il-a il-rev',TOP)}${im('il-b il-rev',BOT)}${im('il-c',DOT)}</div>
<span class="intro-beam" aria-hidden="true"><i class="il-beam"></i></span>
</div></div>
<i class="intro-disc" aria-hidden="true"></i>`;
document.body.appendChild(el);
const q=gsap.utils.selector(el),pick=(s:string)=>q(s)[0] as HTMLElement;
const stage=pick('.intro-stage'),jolt=pick('.intro-jolt'),logo=pick('.intro-logo'),disc=pick('.intro-disc'),glow=pick('.intro-glow'),beam=pick('.il-beam'),dash=pick('.il-dash'),slash=pick('.il-slash'),imgA=pick('.il-a'),imgB=pick('.il-b'),imgDot=pick('.il-c'),arc=pick('.il-arc');
/* the dot's screen circle and the scale that makes the 100px disc cover the farthest corner of the screen;
   measured before the stage is tilted so they are the settled (level) coordinates the dot expands from */
const lr=logo.getBoundingClientRect(),vw=innerWidth,vh=innerHeight,vmax=Math.max(vw,vh)/100,vh1=vh/100;
const dx=lr.left+lr.width*DX,dy=lr.top+lr.height*DY,dia=lr.width*DD;
const far=Math.max(...[[0,0],[vw,0],[0,vh],[vw,vh]].map(([x,y])=>Math.hypot(x-dx,y-dy)));
const discIn=dia/100,discOut=far*2*1.04/100;
gsap.set(disc,{left:dx,top:dy,scale:discIn,opacity:0});
gsap.set(el,{clipPath:'inset(0% 0% 0% 0%)'});
/* construction lines and rings start hidden (pathLength=1, dashoffset=1) and draw to 0; the arc starts up-left */
gsap.set(q('.intro-guides line'),{strokeDashoffset:1});
gsap.set(q('.intro-rings circle:not(.il-arc)'),{strokeDashoffset:1});
gsap.set(arc,{rotation:-260,opacity:0,svgOrigin:'770 242'});
gsap.set(imgDot,{filter:'brightness(1)'});/* explicit start so the bloom tween brightens from 1 (not from 0) */
gsap.set(logo,{transformOrigin:`${DX*100}% ${DY*100}%`});
/* the stage starts tilted (the film's camera roll) and levels out; the inner wrapper only carries the tremors */
const TILT=-10.5;
gsap.set(stage,{rotation:TILT,transformOrigin:'50% 50%'});
gsap.set(jolt,{transformOrigin:'50% 50%'});
/* both rows start hidden behind their diagonal mask; mask-position 100% -> 0% reveals them left to right */
const mask=(node:HTMLElement,p:number)=>{const v=`${p}% 0%`;node.style.setProperty('mask-position',v);node.style.setProperty('-webkit-mask-position',v)};
const ma={p:100},mb={p:100};mask(imgA,100);mask(imgB,100);
let lifted=false,skipped=false;
const lift=()=>{
 if(lifted)return;lifted=true;removeEventListener('pointerdown',skip);removeEventListener('keydown',skip);
 gsap.timeline({onComplete:()=>{el.remove();root.classList.remove('intro-on');lockScroll(false)}})
  .to(el,{clipPath:'inset(0% 0% 100% 0%)',duration:.88,ease:'expo.inOut'})
  .add(()=>{root.classList.remove('intro-on');riseTitle()},'-=.45');
};
const skip=()=>{if(lifted||skipped)return;skipped=true;removeEventListener('pointerdown',skip);removeEventListener('keydown',skip);tl.kill();
 gsap.killTweensOf([stage,jolt]);gsap.set(stage,{rotation:0});gsap.set(jolt,{x:0,y:0,rotation:0});
 gsap.to(disc,{opacity:1,scale:discOut,duration:.36,ease:'power2.in',onComplete:lift})};
/* Timings (about 4.7s in all; a click skips). S stretches the construction by 1.48 so the assembly lasts one second
   longer than v2: 0.00 dash pops · 0.33 violet beam shoots across · 0.53-2.22 guides and rings draw, the arc sweeps
   round · 1.48 white beam sweeps · 1.51 ICT · 1.95 RTV · 2.28 dot fills + violet bloom · 3.08 dot covers the screen.
   The stage tilts from -10.5deg to level over 2.9s; tremors jolt at 2.10, 2.52 and 2.80 (the dot's fill). */
const S=1.48,T=(t:number)=>+(t*S).toFixed(3),EX=T(2.08);
const tl=gsap.timeline({paused:true,onComplete:lift})
 .fromTo(stage,{rotation:TILT},{rotation:0,duration:2.9,ease:'power1.inOut'},0)
 .fromTo(dash,{scale:.2,opacity:0,rotate:-10},{scale:1,opacity:1,rotate:0,duration:.24,ease:'back.out(2.6)'},0)
 .to(dash,{scaleX:1.12,scaleY:.86,duration:.08,yoyo:true,repeat:1,ease:'sine.inOut'},.08)
 .fromTo(slash,{scaleX:.004,opacity:1},{scaleX:1,duration:.3,ease:'power4.out'},T(.22))
 .to(dash,{opacity:0,scale:.5,duration:.14,ease:'power1.in'},T(.25))
 .to(slash,{scaleY:.3,opacity:0,duration:.8,ease:'power2.out'},T(.52))
 .to(q('.gD1'),{strokeDashoffset:0,duration:T(.55),ease:'power2.out'},T(.36))
 .to(q('.gD2'),{strokeDashoffset:0,duration:T(.55),ease:'power2.out'},T(.46))
 .to(q('.gD3'),{strokeDashoffset:0,duration:T(.5),ease:'power2.out'},T(.56))
 .to(q('.gH1'),{strokeDashoffset:0,duration:T(.46),ease:'power2.out'},T(.66))
 .to(q('.gH2'),{strokeDashoffset:0,duration:T(.46),ease:'power2.out'},T(.72))
 .to(q('.gH3'),{strokeDashoffset:0,duration:T(.46),ease:'power2.out'},T(.78))
 .to(q('.gH4'),{strokeDashoffset:0,duration:T(.46),ease:'power2.out'},T(.84))
 .to(q('.gVa'),{strokeDashoffset:0,duration:T(.44),ease:'power2.out'},T(.76))
 .to(q('.gVb'),{strokeDashoffset:0,duration:T(.44),ease:'power2.out'},T(.82))
 .to(q('.gVc'),{strokeDashoffset:0,duration:T(.44),ease:'power2.out'},T(.88))
 .to(q('.il-ro'),{strokeDashoffset:0,duration:T(.5),ease:'power2.inOut'},T(.84))
 .to(q('.il-ro2'),{strokeDashoffset:0,duration:T(.5),ease:'power2.inOut'},T(.90))
 .to(q('.il-rdo'),{strokeDashoffset:0,duration:T(.48),ease:'power2.inOut'},T(.88))
 .to(q('.il-rdi'),{strokeDashoffset:0,duration:T(.48),ease:'power2.inOut'},T(.94))
 .to(arc,{opacity:1,duration:T(.14),ease:'power1.out'},T(.92))
 .to(arc,{rotation:0,duration:T(1.12),ease:'power1.inOut'},T(.92))
 .set(beam,{y:64*vmax,opacity:0},T(1.0))
 .to(beam,{opacity:1,duration:.18,ease:'power1.out'},T(1.0))
 .to(beam,{y:-64*vmax,duration:T(.62),ease:'power1.inOut'},T(1.0))
 .to(beam,{opacity:0,duration:.24,ease:'power1.in'},T(1.48))
 .to(ma,{p:0,duration:T(.5),ease:'power2.inOut',onUpdate:()=>mask(imgA,ma.p)},T(1.02))
 .to(mb,{p:0,duration:T(.5),ease:'power2.inOut',onUpdate:()=>mask(imgB,mb.p)},T(1.32))
 .fromTo(imgDot,{scale:.18,opacity:0},{scale:1,opacity:1,duration:T(.38),ease:'back.out(2.4)'},T(1.54))
 .to(glow,{opacity:1,duration:T(.42),ease:'power2.out'},T(1.5))
 .to(imgDot,{filter:'brightness(1.35)',duration:T(.16),ease:'power1.out'},T(1.9))
 .to(imgDot,{filter:'brightness(1)',duration:T(.16),ease:'power1.in'},T(2.06))
 .to(glow,{scale:1.32,duration:.72,ease:'power2.in'},EX)
 .to(logo,{scale:1.05,duration:.72,ease:'power2.in'},EX)
 .to(disc,{opacity:1,duration:.05},EX)
 .to(disc,{scale:discOut,duration:.72,ease:'power3.inOut'},EX);
/* tremors (from the film): decaying jolts of the stage, larger vertically; the light ones hit while the white beam
   writes ICT / RTV, the strong one (with a tiny wobble) hits as the dot fills. Amplitudes are in % of viewport height. */
const addJolt=(t0:number,ys:number[],xs:number[],rots:number[],step:number)=>{
 let t=t0;
 ys.forEach((y,i)=>{const last=i===ys.length-1;
  tl.to(jolt,{y:+(y*vh1).toFixed(2),x:+(xs[i]*vh1).toFixed(2),rotation:rots[i],duration:step,ease:last?'power2.out':'none'},+t.toFixed(3));
  t+=step;});
};
addJolt(2.10,[.58,-.93,.52,-.34,.18,0],[.10,-.16,.09,-.05,.02,0],[0,0,0,0,0,0],.04);
addJolt(2.52,[.50,-.82,.46,-.30,.15,0],[.09,-.14,.08,-.05,.02,0],[0,0,0,0,0,0],.04);
addJolt(EX-.28,[1.85,-1.12,.65,-.37,.19,.05,0],[-.56,.74,-.37,.28,-.09,.03,0],[.34,-.24,.12,-.10,.04,0,0],.038);
addEventListener('pointerdown',skip);addEventListener('keydown',skip);
/* start once the logo is decoded (it is tiny), at most 1s later */
const first=el.querySelector('img')!;Promise.race([first.decode().catch(()=>{}),new Promise(r=>setTimeout(r,1000))]).then(()=>{if(!skipped&&!lifted)tl.play()})}
