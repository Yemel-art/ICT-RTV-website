/* Videos that start on their own (Dec 2026). YouTube first (owner's choice), MP4 uploads too.
   - The poster shows at once; when at least half of the video is on screen it loads and plays, muted (browsers only
     allow sound after a tap), inline on phones. A "Sound on" button unmutes it.
   - Only one video plays at a time: the newest one in view; a video that leaves the screen pauses, and resumes when
     it comes back.
   - A YouTube video that refuses to play here (embedding disabled, removed, private) is replaced by its poster and a
     "Watch on YouTube" link instead of a black box.
   - Reduced motion or data saver: nothing starts by itself; the poster has a Play button (then it plays with sound). */
import {useEffect,useRef,useState} from 'react';import type {Lang} from './i18n/routes';
export const ytId=(u:unknown)=>String(u||'').match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1];
const T={en:{on:'Sound on',off:'Sound off',play:'Play',err:'This video can’t play here.',yt:'Watch on YouTube',bad:'This video could not be loaded.'},
fr:{on:'Activer le son',off:'Couper le son',play:'Lire',err:'Cette vidéo ne peut pas être lue ici.',yt:'Voir sur YouTube',bad:'Cette vidéo n’a pas pu être chargée.'}};
const YT='https://www.youtube-nocookie.com';
type Ctl={pause:()=>void};let playing:Ctl|null=null;/* the one video allowed to play */
const quiet=()=>typeof matchMedia!=='undefined'&&(matchMedia('(prefers-reduced-motion:reduce)').matches||!!(navigator as any).connection?.saveData);

export function Video({yt,mp4,poster,title,lang,cls}:{yt?:string;mp4?:string;poster?:string;title:string;lang:Lang;cls?:string}){
const t=T[lang],box=useRef<HTMLDivElement>(null),frame=useRef<HTMLIFrameElement>(null),vid=useRef<HTMLVideoElement>(null);
const [load,setLoad]=useState(false),[ready,setReady]=useState(false),[muted,setMuted]=useState(true),[err,setErr]=useState(false),[manual,setManual]=useState(false),[loud,setLoud]=useState(false);/* loud: started by the Play button, with sound */
/* Reduced motion / data saver are detected after hydration so the server HTML and the first client render match. */
useEffect(()=>{if(quiet())setManual(true)},[]);
const pic=poster||(yt?`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`:'');
const cmd=(func:string,args:unknown[]=[])=>frame.current?.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}),YT);
const ctl=useRef<Ctl>({pause:()=>{}});
const play=()=>{if(playing&&playing!==ctl.current)playing.pause();playing=ctl.current;if(yt)cmd('playVideo');else vid.current?.play().catch(()=>{})};
ctl.current.pause=()=>{if(yt)cmd('pauseVideo');else vid.current?.pause();if(playing===ctl.current)playing=null};
/* in view: load (first time) and play; out of view: pause */
useEffect(()=>{const b=box.current;if(!b||manual)return;
 const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){setLoad(true);if(ready)play()}else ctl.current.pause()},{threshold:.5});io.observe(b);return()=>io.disconnect()},[ready,manual]);
useEffect(()=>()=>ctl.current.pause(),[]);
/* YouTube player events (state, errors) */
useEffect(()=>{if(!yt||!load)return;const on=(e:MessageEvent)=>{if(e.origin!==YT||e.source!==frame.current?.contentWindow)return;let d:any;try{d=JSON.parse(e.data)}catch{return}
 if(d.event==='onError')setErr(true);
 if(d.event==='onReady'||(d.event==='infoDelivery'&&d.info?.playerState===1))setReady(true)};
 addEventListener('message',on);return()=>removeEventListener('message',on)},[yt,load]);
const hello=()=>{/* subscribe to the player's events, then start (muted unless the visitor pressed Play) */
 frame.current?.contentWindow?.postMessage(JSON.stringify({event:'listening',id:title}),YT);
 ['onReady','onStateChange','onError'].forEach(ev=>cmd('addEventListener',[ev]));setTimeout(()=>{setReady(true);play()},400)};
const sound=()=>{const m=!muted;setMuted(m);if(yt){cmd(m?'mute':'unMute');if(!m)cmd('setVolume',[100])}else if(vid.current)vid.current.muted=m;if(!m)play()};
const origin=typeof location!=='undefined'?location.origin:'';
const src=yt?`${YT}/embed/${yt}?autoplay=1&mute=${loud?0:1}&playsinline=1&loop=1&playlist=${yt}&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(origin)}`:'';
if(err&&yt)return(<div className={'vid is-err '+(cls||'')}>{pic&&<img src={pic} alt={title} loading="lazy"/>}<p className="vid-err"><span>{t.err}</span> <a className="btn line" href={`https://www.youtube.com/watch?v=${yt}`} target="_blank" rel="noopener noreferrer">{t.yt} ↗</a></p></div>);
if(err)return <div className={'vid is-err '+(cls||'')}><p className="vid-err err" role="alert">{t.bad}</p></div>;
return(<div ref={box} className={'vid'+(ready?' is-ready':'')+(cls?' '+cls:'')} data-cursor={load?'':'play'}>
{load&&yt&&<iframe ref={frame} src={src} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen onLoad={hello} loading="lazy"/>}
{load&&mp4&&<video ref={vid} src={mp4} poster={pic||undefined} muted={muted} loop playsInline autoPlay={!manual||loud} preload="metadata" controls={!muted||manual}
 onCanPlay={()=>{setReady(true);if(!manual||loud)play()}} onError={()=>setErr(true)} aria-label={title}/>}
{pic&&<img className="vid-poster" src={pic} alt={title} loading="lazy"/>}
{!load&&<button type="button" className="vid-play" aria-label={`${t.play} : ${title}`} onClick={()=>{setLoud(true);setMuted(false);setLoad(true)}}><span className="play" aria-hidden="true"/></button>}
{load&&!loud&&<button type="button" className="vid-snd label" aria-pressed={!muted} onClick={sound}><i aria-hidden="true" className={muted?'is-off':'is-on'}/>{muted?t.on:t.off}</button>}</div>)}
