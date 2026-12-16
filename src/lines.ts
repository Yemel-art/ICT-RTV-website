/* Construction lines (brand guidelines p.14 and the cover, Dec 2026).
   In the brand book the lines are never decoration: they are the logo's own guides extended across the whole frame,
   the cap line and baseline of each row of letters, the left edge, and the two strokes of the V carried on until
   they cross. The website uses them the same way, on title cards only (the brand's "openers and title cards"):
   each page title (and the home slogan) is constructed with its own guides, which draw in as the title rises.
   - horizontals: the cap line of the first line, then the baseline of every line (the first baseline in violet,
     as on the cover, where it carries the dot)
   - a vertical on the title's left edge
   - two diagonals at the angles of the V, crossing where the title ends, like the V's point
   Lines: Chalk at 16%, 1px; they redraw on resize. Reduced motion: drawn at once. */
import gsap from 'gsap';
const NS='http://www.w3.org/2000/svg';
/* V strokes of the logo (logo-dark anatomy): left stroke 0.5 px across per px down, right stroke 0.57 */
const VL=.5,VR=.57;
let current:{svg:SVGSVGElement;off:()=>void}|null=null;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

/** the line boxes of a block of text, merged per line, in viewport coordinates */
function lineBoxes(el:HTMLElement){const r=document.createRange();r.selectNodeContents(el);
const rows:{top:number;bottom:number;left:number;right:number}[]=[];
for(const b of Array.from(r.getClientRects())){if(b.width<2||b.height<2)continue;
 const row=rows.find(x=>Math.abs((x.top+x.bottom)/2-(b.top+b.bottom)/2)<b.height*.35);
 if(row){row.top=Math.min(row.top,b.top);row.bottom=Math.max(row.bottom,b.bottom);row.left=Math.min(row.left,b.left);row.right=Math.max(row.right,b.right)}
 else rows.push({top:b.top,bottom:b.bottom,left:b.left,right:b.right})}
return rows.sort((a,b)=>a.top-b.top)}

/* measure the title where it rests: drop the transforms (rise, scroll scale) of the title and its parents for the
   duration of the measurement; nothing is painted in between */
function geometry(title:HTMLElement,host:HTMLElement){const chain:HTMLElement[]=[];for(let e:HTMLElement|null=title;e&&e!==host;e=e.parentElement)chain.push(e);
const saved=chain.map(e=>e.style.transform);chain.forEach(e=>e.style.transform='none');
try{return measure(title,host)}finally{chain.forEach((e,i)=>e.style.transform=saved[i])}}
function measure(title:HTMLElement,host:HTMLElement){const hr=host.getBoundingClientRect(),W=document.documentElement.clientWidth;
const fs=parseFloat(getComputedStyle(title).fontSize)||48;
const rows=lineBoxes(title);if(!rows.length)return null;
/* Archivo: cap height ~0.71 em, the glyph box is centred on the line box */
const mid=(r:typeof rows[0])=>(r.top+r.bottom)/2-hr.top,cap=fs*.71;
const H=Math.min(hr.height,(rows[rows.length-1].bottom-hr.top)+innerHeight*.7);
const hz:{y:number;v?:boolean}[]=[{y:mid(rows[0])-cap*.55}];
rows.forEach((r,i)=>hz.push({y:mid(r)+cap*.45,v:i===0}));
const x0=Math.min(...rows.map(r=>r.left))-hr.left+(hr.left);/* viewport x of the title's edge */
const last=rows[rows.length-1],tipX=last.right,tipY=mid(last)+cap*.45;
return {W,H,left:-hr.left,hz,x0,tipX,tipY}}

function draw(svg:SVGSVGElement,g:NonNullable<ReturnType<typeof geometry>>){
svg.setAttribute('viewBox',`0 0 ${g.W} ${g.H}`);svg.style.left=g.left+'px';svg.style.width=g.W+'px';svg.style.height=g.H+'px';
const L:[number,number,number,number,string][]=[];
g.hz.forEach(h=>L.push([0,h.y,g.W,h.y,h.v?'v':'']));
L.push([g.x0,0,g.x0,g.H,'']);
L.push([g.tipX-g.tipY*VL,0,g.tipX+(g.H-g.tipY)*VL,g.H,'d']);
L.push([g.tipX+g.tipY*VR,0,g.tipX-(g.H-g.tipY)*VR,g.H,'d']);
let ls=Array.from(svg.querySelectorAll('line'));
while(ls.length<L.length){const l=document.createElementNS(NS,'line');l.setAttribute('pathLength','1');svg.appendChild(l);ls.push(l)}
ls.slice(L.length).forEach(l=>l.remove());ls=ls.slice(0,L.length);
L.forEach(([a,b,c,d,k],i)=>{const l=ls[i];l.setAttribute('x1',String(a));l.setAttribute('y1',String(b));l.setAttribute('x2',String(c));l.setAttribute('y2',String(d));l.setAttribute('class',k)});
return ls}

/** Construct a title: draw its guides behind it, inside its section. Replaces the previous page's lines. */
export function construct(title:HTMLElement|null){current?.off();current=null;if(!title||title.classList.contains('sr'))return;/* a title kept for screen readers only gets no lines */
const host=(title.closest('.ch-hero,.side-hero,header,section,main') as HTMLElement)||title.parentElement!;
if(getComputedStyle(host).position==='static')host.style.position='relative';
const g=geometry(title,host);if(!g)return;
const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','cons');svg.setAttribute('aria-hidden','true');svg.setAttribute('preserveAspectRatio','none');
host.prepend(svg);const ls=draw(svg,g);
if(!reduced()){gsap.set(ls,{strokeDasharray:1,strokeDashoffset:1});
 gsap.to(ls,{strokeDashoffset:0,duration:1.6,ease:'expo.inOut',stagger:.09,delay:.15,clearProps:'strokeDasharray,strokeDashoffset'})}
let t=0;const again=()=>{clearTimeout(t);t=window.setTimeout(()=>{if(!svg.isConnected)return;const n=geometry(title,host);if(n)draw(svg,n)},150)};
addEventListener('resize',again);document.fonts?.ready.then(again);
const ro=new ResizeObserver(again);ro.observe(title);/* the web font arriving changes the title's size */
current={svg,off:()=>{removeEventListener('resize',again);ro.disconnect();clearTimeout(t)}}}
