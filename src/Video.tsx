/* Video player (Dec 2026; click-to-load since 28 Dec 2026): YouTube via youtube-nocookie.com, or a legacy MP4
   already hosted in uploads/ (new video uploads are refused; existing files stay readable).
   - Nothing is loaded before the click: only the poster (the item's image, or the YouTube still) and a Play button
     are in the page. A click creates the player (iframe on youtube-nocookie.com or <video controls>) with sound.
   - A YouTube video that refuses to play here (embedding disabled, removed, private) is replaced by its poster and a
     "Watch on YouTube" link instead of a black box. */
import {useEffect,useRef,useState} from 'react';import type {Lang} from './i18n/routes';import {ytId,ytPlayerSrc} from './yt';
export {ytId};
const T={en:{play:'Play',err:'This video can’t play here.',yt:'Watch on YouTube',bad:'This video could not be loaded.'},
fr:{play:'Lire',err:'Cette vidéo ne peut pas être lue ici.',yt:'Voir sur YouTube',bad:'Cette vidéo n’a pas pu être chargée.'}};
const YT='https://www.youtube-nocookie.com';

export function Video({yt,mp4,poster,title,lang,cls}:{yt?:string;mp4?:string;poster?:string;title:string;lang:Lang;cls?:string}){
 const t=T[lang],frame=useRef<HTMLIFrameElement>(null);
 const [load,setLoad]=useState(false),[ready,setReady]=useState(false),[err,setErr]=useState(false);
 const pic=poster||(yt?`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`:'');
 /* YouTube player errors (embedding disabled, removed, private) → poster + "Watch on YouTube" link. */
 useEffect(()=>{if(!yt||!load)return;const on=(e:MessageEvent)=>{if(e.origin!==YT||e.source!==frame.current?.contentWindow)return;let d:any;try{d=JSON.parse(e.data)}catch{return}
  if(d.event==='onError')setErr(true);
  if(d.event==='onReady'||d.event==='onStateChange'||d.event==='infoDelivery')setReady(true)};
  addEventListener('message',on);return()=>removeEventListener('message',on)},[yt,load,title]);
 const origin=typeof location!=='undefined'?location.origin:'';
 const src=yt?ytPlayerSrc(yt,{api:true})+(origin?'&origin='+encodeURIComponent(origin):''):'';
 if(err&&yt)return(<div className={'vid is-err '+(cls||'')}>{pic&&<img src={pic} alt={title} loading="lazy"/>}<p className="vid-err"><span>{t.err}</span> <a className="btn line" href={`https://www.youtube.com/watch?v=${yt}`} target="_blank" rel="noopener noreferrer">{t.yt} ↗</a></p></div>);
 if(err)return <div className={'vid is-err '+(cls||'')}><p className="vid-err err" role="alert">{t.bad}</p></div>;
 return(<div className={'vid'+(ready?' is-ready':'')+(cls?' '+cls:'')}>
 {load&&yt&&<iframe ref={frame} src={src} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen onLoad={()=>{frame.current?.contentWindow?.postMessage(JSON.stringify({event:'listening',id:title}),YT);['onReady','onStateChange','onError'].forEach(ev=>frame.current?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'addEventListener',args:[ev]}),YT))}}/>}
 {load&&!yt&&mp4&&<video src={mp4} poster={pic||undefined} playsInline preload="auto" controls autoPlay onCanPlay={()=>setReady(true)} onError={()=>setErr(true)} aria-label={title}/>}
 {pic&&<img className="vid-poster" src={pic} alt={title} loading="lazy"/>}
 {!load&&<button type="button" className="vid-play" aria-label={`${t.play} : ${title}`} onClick={()=>setLoad(true)}><span className="play" aria-hidden="true"/></button>}
 </div>)}
