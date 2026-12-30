import {useEffect,useState} from 'react';import {bootHere} from './boot';import {dateParts,fmtDate} from './data/dates';import type {Lang,PageKey} from './i18n/routes';import {NAV} from './i18n/messages';import {Navigate,useParams} from 'react-router-dom';import {path} from './i18n/routes';import L from './components/L';import {useReveal} from './reveal';import {setTone,showTone} from './film';import {Video,ytId} from './Video';import Breadcrumb,{PageCrumbs,crumbLabel} from './components/Breadcrumb';import NotFound from './components/NotFound';import {completeIn} from './i18n/translation';import {teamNames} from './lib/team';
type It={id:number;slug:string;date:string|null;media:{path:string;thumb?:string|null;credit?:string;srcset?:string}|null;data:Record<string,any>};
const tr=(o:any,l:Lang):string=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const Z={en:{up:'Upcoming',past:'Past',noev:'No events yet.',nopod:'No podcasts yet.',noteam:'The team will be introduced here soon.',notv:'Shows will appear here soon.',noradio:'Programmes will be presented here.',with:'With',play:'Play',load:'Loading…',err:'This video could not be loaded.',more:'More information',photo:'Photo',next:'Next show',nfShow:'Show not found.',trailer:'Watch'},
fr:{up:'À venir',past:'Passés',noev:'Aucun événement pour le moment.',nopod:'Aucun podcast pour le moment.',noteam:'L’équipe sera présentée ici bientôt.',notv:'Les émissions apparaîtront ici bientôt.',noradio:'Les programmes seront présentés ici.',with:'Avec',play:'Lire',load:'Chargement…',err:'Cette vidéo n’a pas pu être chargée.',more:'Plus d’informations',photo:'Photo',next:'Émission suivante',nfShow:'Émission introuvable.',trailer:'Regarder'}};
function useItems(type:string){const init=()=>{const a=bootHere()?.items?.[type];if(!a)return null;return ['team','shows','radio'].includes(type)?[...a].sort((x,y)=>x.id-y.id):a as It[]};
const [l,setL]=useState<It[]|null>(init);useEffect(()=>{if(init())return;fetch('/api/items/'+type).then(r=>r.json()).then((a:It[])=>setL(['team','shows','radio'].includes(type)?[...a].sort((x,y)=>x.id-y.id):a)).catch(()=>setL([]))},[type]);return l}
const when=(d:string|null,l:Lang)=>fmtDate(d,l,true);
const ext=(u:string)=>/^https?:\/\//i.test(u)?u:'';/* only real http(s) links are rendered */
const Img=({m,cls,vt,alt=''}:{m:It['media'];cls?:string;vt?:'morph'|'hero';alt?:string})=>{const a=vt?{['data-'+vt]:''}:{};/* morph source / hero target for page transitions */
const hero=m?.srcset&&vt==='hero'?{srcSet:m.srcset,sizes:'100vw'}:{};
const im=<img src={vt==='hero'?m?.path:(m?.thumb||m?.path)} {...hero} alt={alt} loading={vt==='hero'?undefined:'lazy'} {...a}/>;/* kbw: frame for the slow Ken Burns zoom (src/film.ts); not on portraits */
return m&&!/\.mp4$/.test(m.path)?<figure className={cls}>{cls==='portrait'?im:<span className="kbw">{im}</span>}{m.credit&&<figcaption className="label">{m.credit}</figcaption>}</figure>:<div className={'ph '+(cls||'')} {...a}/>};
function Shell({k,lang,l,empty,children}:{k:PageKey;lang:Lang;l:It[]|null;empty:string;children:React.ReactNode}){
return(<main id="main" className="page"><PageCrumbs lang={lang} k={k}/><p className="label">ICT.RTV</p><h1>{NAV[lang][k]}</h1>{l===null?<p>{Z[lang].load}</p>:!l.length?<p className="note">{empty}</p>:children}</main>)}
const DP=(d:string|null,l:Lang)=>dateParts(d,l);
export function Events({lang}:{lang:Lang}){const z=Z[lang],l=useItems('events'),now=bootHere()?.now??Date.now();useReveal(l?.length);
const up=(l||[]).filter(e=>!e.date||new Date(e.date).getTime()>=now).sort((a,b)=>String(a.date).localeCompare(String(b.date))),past=(l||[]).filter(e=>e.date&&new Date(e.date).getTime()<now);
const Card=({e,old}:{e:It;old?:boolean})=>{const p=DP(e.date,lang);return(<article className={'ev'+(old?' past':'')} data-reveal>{p?<div className="ev-date" aria-hidden="true"><strong suppressHydrationWarning>{p.day}</strong><span className="label" suppressHydrationWarning>{p.mon} {p.yr}</span></div>:<div/>}
<div className="ev-body"><p className="label" suppressHydrationWarning>{when(e.date,lang)}{e.data.location?' · '+e.data.location:''}</p><h2><L to={`${path('events',lang)}/${e.slug}`} morph>{tr(e.data.title,lang)}</L></h2><p>{tr(e.data.description,lang)}</p>
{ext(e.data.link||'')&&<a className="btn line" href={ext(e.data.link)} target="_blank" rel="noopener noreferrer">{z.more}</a>}</div><Img m={e.media} vt="morph" alt={tr(e.data.title,lang)}/></article>)};
return(<Shell k="events" lang={lang} l={l} empty={z.noev}>{!!up.length&&<><h2 className="sub"><span className="block">{z.up}</span></h2>{up.map(e=><Card key={e.id} e={e}/>)}</>}{!!past.length&&<><h2 className="sub">{z.past}</h2>{past.map(e=><Card key={e.id} e={e} old/>)}</>}</Shell>)}
/* Video player: YouTube link (youtube-nocookie, loaded on click) or legacy uploaded MP4 still readable (src/Video.tsx) */
function Player({it,lang}:{it:It;lang:Lang}){const yt=ytId(it.data.video_url),mp4=!!it.media&&/\.mp4$/i.test(it.media.path),title=tr(it.data.title,lang);
if(!yt&&!mp4)return <div className="thumb">{it.media?<img src={it.media.thumb||it.media.path} alt={title} loading="lazy"/>:<span className="ph"/>}</div>;
return <Video yt={yt||undefined} mp4={mp4&&!yt?it.media!.path:undefined} poster={it.media&&!mp4?(it.media.thumb||it.media.path):undefined} title={title} lang={lang} cls="player"/>}
export function Podcasts({lang}:{lang:Lang}){const l=useItems('podcasts');useReveal(l?.length);const f=l?.[0],rest=(l||[]).slice(1);
return(<Shell k="podcasts" lang={lang} l={l} empty={Z[lang].nopod}>{f&&<article className="pod-feat" data-reveal><Player it={f} lang={lang}/><div><p className="label" suppressHydrationWarning>{when(f.date,lang)}</p><h2>{tr(f.data.title,lang)}</h2><p>{tr(f.data.description,lang)}</p></div></article>}
{!!rest.length&&<div className="pods">{rest.map(p=>(<article key={p.id} data-reveal><Player it={p} lang={lang}/><p className="label" suppressHydrationWarning>{when(p.date,lang)}</p><h2>{tr(p.data.title,lang)}</h2><p>{tr(p.data.description,lang)}</p></article>))}</div>}</Shell>)}
export function Team({lang}:{lang:Lang}){const l=useItems('team');useReveal(l?.length);
return(<Shell k="team" lang={lang} l={l} empty={Z[lang].noteam}><div className="team">{l?.map((m,i)=>{const nm=teamNames(m.data);return(<article key={m.id} data-reveal><span className="label">{String(i+1).padStart(2,'0')}</span><Img m={m.media} cls="portrait" alt={m.data.name||nm.main}/><h2>{nm.main}</h2>{nm.full&&<p className="team-full">{nm.full}</p>}<p className="label">{tr(m.data.role,lang)}</p><p>{tr(m.data.bio,lang)}</p>{ext(m.data.link||'')&&<a href={ext(m.data.link)} target="_blank" rel="noopener noreferrer">{nm.main} ↗</a>}</article>)})}</div></Shell>)}
const ACC:Record<string,string>={'angle mort':'#E10600',yahbad:'#FF3D8B'};/* show colours from the brand guidelines */
const accent=(s:It)=>ACC[String(s.data.name).toLowerCase()]||'var(--violet)';
const pad=(i:number)=>String(i).padStart(2,'0');
export function Shows({lang}:{lang:Lang}){const l=useItems('shows');useReveal(l?.length);
return(<Shell k="tv" lang={lang} l={l} empty={Z[lang].notv}>{l?.map((s,i)=>(<article key={s.id} className={'show'+(i%2?' flip':'')} data-reveal style={{borderTopColor:accent(s)}}>
<div className="show-t"><span className="label">{pad(i+1)}</span><h2><L to={`${path('tv',lang)}/${s.slug}`} morph>{s.data.name}</L></h2><p>{tr(s.data.description,lang)}</p></div><Img m={s.media} vt="morph" alt={s.data.name}/></article>))}</Shell>)}
/* Show page (Dec 2026): number, name in Archivo Expanded, the photo the card grew from, the text, an optional trailer,
   then the next show as a large card that grows into its own page, so the shows read as one continuous reel. */
export function ShowDetail({lang}:{lang:Lang}){const z=Z[lang],{slug}=useParams(),l=useItems('shows');
const i=l?l.findIndex(x=>x.slug===slug):-1,s=l&&i>=0?l[i]:null,nx=l&&s&&l.length>1?l[(i+1)%l.length]:null;
useEffect(()=>{if(s)document.title=s.data.name+' · ICT.RTV'},[s]);
useEffect(()=>{if(s)setTone(showTone(accent(s)),1.6)},[s]);/* the page settles into the show's deep tone */
const back=<L to={path('tv',lang)}>← {NAV[lang].tv}</L>;
if(l===null)return <main className="page"><p>{z.load}</p></main>;
if(!s)return <NotFound lang={lang}/>;if(lang==='en'&&!completeIn(s.data,['name','description'],'en'))return <Navigate to={path('tv',lang)} replace/>;
const meta=[tr(s.data.schedule,lang),s.data.presenters?`${z.with} ${s.data.presenters}`:''].filter(Boolean).join(' · '),yt=!!ytId(s.data.video_url);
return(<main id="main" key={s.slug} className="page show-page" style={{['--acc' as any]:accent(s)}}><Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].tv,to:path('tv',lang)},{name:s.data.name}]}/>{back}
<p className="label show-n"><span>{pad(i+1)}</span> / {pad(l.length)}{meta?' · '+meta:''}</p><h1>{s.data.name}</h1>
<Img m={s.media} cls="show-hero" vt="hero" alt={s.data.name}/>
<div className="show-body">{tr(s.data.description,lang).split(/\n{2,}/).map((p:string,k:number)=><p key={k}>{p}</p>)}</div>
{yt&&<section className="show-tr"><p className="label">{z.trailer}</p><Player it={{...s,data:{...s.data,title:s.data.name}}} lang={lang}/></section>}
{nx&&<article className="show-next" style={{borderTopColor:accent(nx)}}><p className="label">{z.next} · {pad((i+1)%l.length+1)}</p>
<L to={`${path('tv',lang)}/${nx.slug}`} className="show-next-a" morph><span className="show-next-n">{nx.data.name}</span><span className="show-next-g" aria-hidden="true">→</span></L><Img m={nx.media} cls="show-next-img" vt="morph" alt={nx.data.name}/></article>}
</main>)}
export function EventDetail({lang}:{lang:Lang}){const z=Z[lang],{slug}=useParams(),initE=()=>{const b=bootHere();return b?.item&&b.item.slug===slug?b.item as It:null};
const [e,setE]=useState<It|null|false>(initE);
useEffect(()=>{if(initE())return;fetch('/api/items/events/'+slug).then(r=>r.ok?r.json():false).then(setE).catch(()=>setE(false))},[slug]);
useEffect(()=>{if(e)document.title=tr(e.data.title,lang)+' · ICT.RTV'},[e,lang]);
const back=<L to={path('events',lang)}>← {NAV[lang].events}</L>;
if(e===null)return <main className="page"><p>{z.load}</p></main>;
if(!e)return <NotFound lang={lang}/>;if(lang==='en'&&!completeIn(e.data,['title','description'],'en'))return <Navigate to={path('events',lang)} replace/>;
const evYt=ytId(e.data.video_url);
return(<main id="main" className="page article"><Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].events,to:path('events',lang)},{name:tr(e.data.title,lang)}]}/>{back}<p className="label" suppressHydrationWarning>{when(e.date,lang)}{e.data.location?' · '+e.data.location:''}</p><h1>{tr(e.data.title,lang)}</h1><Img m={e.media} vt="hero" alt={tr(e.data.title,lang)}/>
{tr(e.data.description,lang).split(/\n{2,}/).map((p:string,i:number)=><p key={i}>{p}</p>)}
{evYt&&<section className="show-tr"><p className="label">{z.trailer}</p><Video yt={evYt} poster={e.media&&!/\.mp4$/i.test(e.media.path)?(e.media.thumb||e.media.path):undefined} title={tr(e.data.title,lang)} lang={lang}/></section>}
{ext(e.data.link||'')&&<a className="btn line" href={ext(e.data.link)} target="_blank" rel="noopener noreferrer">{z.more}</a>}</main>)}
export function Radio({lang}:{lang:Lang}){const z=Z[lang],l=useItems('radio');useReveal(l?.length);
return(<main id="main" className="page"><PageCrumbs lang={lang} k="radio"/><p className="label">ICT.RTV</p><div className="slit"><h1>{NAV[lang].radio}</h1></div>
{l===null?<p>{z.load}</p>:!l.length?<p className="note">{z.noradio}</p>:<div className="progs">{l.map((r,i)=>{const meta=[r.data.presenters?`${z.with} ${r.data.presenters}`:'',tr(r.data.schedule,lang)].filter(Boolean).join(' · ');
return(<article key={r.id} className="prog" data-reveal><span className="label">{String(i+1).padStart(2,'0')}</span><div><h2>{tr(r.data.title,lang)}</h2><p>{tr(r.data.description,lang)}</p>{meta&&<p className="label">{meta}</p>}</div><Img m={r.media} alt={tr(r.data.title,lang)}/></article>)})}</div>}</main>)}
