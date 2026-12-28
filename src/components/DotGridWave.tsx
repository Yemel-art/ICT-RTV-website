/* Dot-grid wave backdrop (Dec 2026) — the background the client designed in AIDesigner, rebuilt as a
   self-contained React component: same WebGL shader and parameters (dot grid, slow diagonal wave, magnetic lens +
   ripple under the pointer), no external script, no network call, no watermark.
   Colours are the brand's Lilac (#C29BFF) and ICT Violet (#7833D8); background is pure black (#000000) instead of the
   demo's navy so it stays on the v1.2 charte. Rendered by App as a fixed layer (.fx, z-index -1, #root is an
   isolated stacking context) on the 3 big pages only: Accueil, Production and Média. Other pages and the admin
   dashboard get the static dotted layer instead (no animation).
   - prefers-reduced-motion: one still frame, no loop, no pointer lens (follows the media query live).
   - DPR capped at 1.5; 30 fps on touch screens, 60 fps elsewhere; background tabs pause automatically.
   - No WebGL: the canvas hides itself (data-off) and .fx falls back to the old static dotted pattern.
   Props are read once on mount (they never change on the site). */
import {useEffect,useRef} from 'react';

const VERT=`attribute vec2 a_pos;varying vec2 v_uv;void main(){v_uv=a_pos*0.5+0.5;gl_Position=vec4(a_pos,0.,1.);}`;
const FRAG=`precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time,u_spacing,u_dotsize,u_wavescale,u_wavespeed,u_angle,u_falloff,u_bgalpha,u_colorCount,u_scroll;
uniform vec2 u_mouse;
uniform float u_mouseAct,u_mouseStr;
uniform vec3 u_bg,u_c0,u_c1,u_c2,u_c3;

vec3 pick(float i){
  float k=mod(i,u_colorCount);
  if(k<0.5)return u_c0; if(k<1.5)return u_c1; if(k<2.5)return u_c2; return u_c3;
}
void main(){
  float aspect=u_res.x/max(u_res.y,1.0);
  /* The dot grid follows the page scroll (subtle parallax, updated by the frame loop). */
  vec2 uv=vec2(v_uv.x*aspect,v_uv.y)+vec2(0.0,u_scroll);
  float cells=mix(48.0,16.0,u_spacing);
  vec2 g=uv*cells;
  vec2 cell=floor(g),f=fract(g);
  vec2 cellCenterUv=(cell+0.5)/cells;
  float rad=radians(u_angle);
  vec2 dir=vec2(cos(rad),sin(rad));
  float phase=dot(cellCenterUv,dir)*6.28318*u_wavescale - u_time*u_wavespeed*2.0;
  float wave=0.5+0.5*sin(phase);
  wave=pow(wave,1.0/max(u_falloff,0.1));

  // magnetic lens: gaussian presence around the smoothed cursor, sampled at the dot centre
  float gate=u_mouseStr*u_mouseAct;
  float md=distance(cellCenterUv,u_mouse);
  float lens=exp(-md*md*14.0)*gate;
  // faint ring-wave drifting outward from the cursor while it moves
  float ripple=(0.5+0.5*sin(md*26.0-u_time*5.0))*exp(-md*4.5)*gate*0.30;
  float lift=min(lens+ripple,1.0);

  float r=u_dotsize*0.5*(0.35+0.65*wave);
  r*=1.0+0.85*lens+0.25*ripple;
  float d=distance(f,vec2(0.5));
  float dot_=smoothstep(r,r*0.55,d);
  vec3 c=mix(pick(0.0),pick(1.0),wave);
  float bright=0.25+0.75*wave;
  bright+=0.95*lift*(1.0-0.35*wave);
  vec3 col=u_bg+c*dot_*bright;
  col+=dot_*lens*lens*0.28*mix(c,vec3(1.0),0.55); // pale core nearest the cursor
  float alpha=clamp(max(u_bgalpha,dot_*min(wave+lift,1.0)),0.0,1.0);
  gl_FragColor=vec4(col,alpha);
}`;
const UNI=['u_res','u_time','u_spacing','u_dotsize','u_wavescale','u_wavespeed','u_angle','u_falloff','u_bgalpha','u_colorCount','u_scroll','u_mouse','u_mouseAct','u_mouseStr','u_bg','u_c0','u_c1','u_c2','u_c3'];

export type DotGridWaveProps={colors?:string[];bg?:string;bgAlpha?:number;spacing?:number;dotSize?:number;waveScale?:number;waveSpeed?:number;angle?:number;falloff?:number;mouse?:number;className?:string};
const hex=(s:string):[number,number,number]=>{let h=s.replace('#','');if(h.length===3||h.length===4)h=h.split('').map(c=>c+c).join('');if(h.length===8)h=h.slice(0,6);const n=parseInt(h,16)||0;return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};

function initWave(cv:HTMLCanvasElement,colors:string[],bg:string,bgAlpha:number,spacing:number,dotSize:number,waveScale:number,waveSpeed:number,angle:number,falloff:number,mouse:number):(()=>void)|undefined{
 const gl=cv.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false}) as WebGLRenderingContext|null;
 if(!gl){cv.dataset.off='1';return}
 const compile=(type:number,src:string)=>{const s=gl.createShader(type);if(!s)return null;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn('[dot-grid-wave]',gl.getShaderInfoLog(s));return null}return s};
 let prog:WebGLProgram|null=null,loc:Record<string,WebGLUniformLocation|null>={};
 const build=()=>{
  const vs=compile(gl.VERTEX_SHADER,VERT),fs=compile(gl.FRAGMENT_SHADER,FRAG);if(!vs||!fs)return false;
  const p=gl.createProgram();if(!p)return false;gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.warn('[dot-grid-wave]',gl.getProgramInfoLog(p));return false}
  prog=p;gl.useProgram(p);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(p,'a_pos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
  loc={};for(const n of UNI)loc[n]=gl.getUniformLocation(p,n);
  const cs=colors.slice(0,4).map(hex);while(cs.length<4)cs.push(cs[cs.length-1]||[0,0,0]);
  gl.uniform1f(loc.u_colorCount,cs.length);
  (['u_c0','u_c1','u_c2','u_c3'] as const).forEach((n,i)=>{const c=cs[i];gl.uniform3f(loc[n],c[0],c[1],c[2])});
  const b=hex(bg);gl.uniform3f(loc.u_bg,b[0],b[1],b[2]);
  gl.uniform1f(loc.u_bgalpha,bgAlpha);gl.uniform1f(loc.u_spacing,spacing);gl.uniform1f(loc.u_dotsize,dotSize);
  gl.uniform1f(loc.u_wavescale,waveScale);gl.uniform1f(loc.u_wavespeed,waveSpeed);gl.uniform1f(loc.u_angle,angle);
  gl.uniform1f(loc.u_falloff,falloff);gl.uniform1f(loc.u_mouseStr,mouse);gl.uniform1f(loc.u_scroll,0);
  return true;
 };
 let pw=1,ph=1;
 const resize=()=>{pw=cv.clientWidth||innerWidth;ph=cv.clientHeight||innerHeight;const dpr=Math.min(window.devicePixelRatio||1,1.5);const w=Math.max(1,Math.round(pw*dpr)),h=Math.max(1,Math.round(ph*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}gl.viewport(0,0,w,h);gl.uniform2f(loc.u_res,w,h)};
 if(!build()){cv.dataset.off='1';return}
 resize();
 let tx=.5,ty=.5,mx=.5,my=.5,act=0,lastMove=-1e9,time=0,prev=0,lastDraw=0,raf=0,running=false;
 const mq=matchMedia('(prefers-reduced-motion:reduce)'),cap=matchMedia('(pointer:coarse)').matches?30:60;
 const paint=(t:number,x:number,y:number,a:number,scroll=0)=>{const aspect=pw/Math.max(ph,1);gl.uniform1f(loc.u_time,t);gl.uniform1f(loc.u_scroll,scroll);gl.uniform2f(loc.u_mouse,x*aspect,1-y);gl.uniform1f(loc.u_mouseAct,a);gl.drawArrays(gl.TRIANGLES,0,3)};
 const still=()=>paint(2.2,.5,.5,0,0);
 const frame=(now:number)=>{if(!running)return;raf=requestAnimationFrame(frame);if(now-lastDraw<1000/cap-2)return;lastDraw=now;
  const dt=Math.min(Math.max((now-prev)/1000,0),.05);prev=now;time+=dt;
  mx+=(tx-mx)*.07;my+=(ty-my)*.07;act+=((now-lastMove<2500?1:0)-act)*.045;
  /* Scroll parallax: the dot grid drifts with the page (one viewport ≈ 12 % of the grid height). */
  const sy=(typeof window!=='undefined'?window.scrollY:0)/Math.max(ph,1)*.12;
  paint(time,mx,my,act,sy)};
 const start=()=>{if(running||mq.matches||!prog)return;running=true;prev=performance.now();lastDraw=0;raf=requestAnimationFrame(frame)};
 const stop=()=>{running=false;cancelAnimationFrame(raf)};
 const onMove=(e:PointerEvent)=>{if(e.pointerType==='touch')return;const r=cv.getBoundingClientRect();if(r.width<1||r.height<1)return;tx=(e.clientX-r.left)/r.width;ty=(e.clientY-r.top)/r.height;lastMove=performance.now()};
 const onMq=()=>{if(mq.matches){stop();still()}else start()};
 const onLost=(e:Event)=>{e.preventDefault();stop()};
 const onRestored=()=>{if(build()){resize();if(mq.matches)still();else start()}};
 window.addEventListener('pointermove',onMove,{passive:true});mq.addEventListener('change',onMq);
 cv.addEventListener('webglcontextlost',onLost);cv.addEventListener('webglcontextrestored',onRestored);
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(!prog)return;resize();if(!running){if(mq.matches)still();else if(!document.hidden)start()}}):null;
 ro?.observe(cv);
 if(mq.matches)still();else start();
 return()=>{stop();window.removeEventListener('pointermove',onMove);mq.removeEventListener('change',onMq);
  cv.removeEventListener('webglcontextlost',onLost);cv.removeEventListener('webglcontextrestored',onRestored);ro?.disconnect()};
}

export default function DotGridWave({colors=['#c29bff','#7833d8'],bg='#000000',bgAlpha=.11,spacing=.27,dotSize=.23,waveScale=.92,waveSpeed=.27,angle=41,falloff=1,mouse=.27,className}:DotGridWaveProps){
const ref=useRef<HTMLCanvasElement>(null);
useEffect(()=>{
 const cv=ref.current;if(!cv)return;
 const html=document.documentElement;
 let cleanup:(()=>void)|undefined,mo:MutationObserver|null=null,to=0,raf1=0,raf2=0,idleId:number|undefined,dead=false;
 const wave=()=>{if(!dead)cleanup=initWave(cv,colors,bg,bgAlpha,spacing,dotSize,waveScale,waveSpeed,angle,falloff,mouse)};
 /* The WebGL wave is decorative and sits behind the content: its shader setup runs when the browser is idle
    (after the first paint, and after the loading intro stops covering the page) instead of competing with it. */
 const idleRun=()=>{if(dead)return;
  const ric=(window as any).requestIdleCallback as ((f:()=>void,o?:{timeout:number})=>number)|undefined;
  if(ric)idleId=ric(wave,{timeout:1800});else to=window.setTimeout(wave,400)};
 if(html.classList.contains('intro-on')){
  mo=new MutationObserver(()=>{if(html.classList.contains('intro-on'))return;mo?.disconnect();mo=null;
   to=window.setTimeout(idleRun,550);/* let the intro panel finish lifting */});
  mo.observe(html,{attributes:true,attributeFilter:['class']});
 }else raf1=requestAnimationFrame(()=>{raf2=requestAnimationFrame(idleRun)});
 return ()=>{dead=true;mo?.disconnect();window.clearTimeout(to);cancelAnimationFrame(raf1);cancelAnimationFrame(raf2);
  if(idleId!==undefined)(window as any).cancelIdleCallback?.(idleId);cleanup?.()};
},[]);
return <canvas ref={ref} className={className} aria-hidden="true"/>;
}

/** Animated background layer for the 3 big pages (Accueil, Production, Média): fixed, never catches the pointer. */
export function Fx(){return <div className="fx" aria-hidden="true"><DotGridWave/></div>}
