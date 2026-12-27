import {useEffect,useState} from 'react';import {useParams} from 'react-router-dom';import {bootHere} from './boot';import {fmtDate} from './data/dates';import type {Lang} from './i18n/routes';import {path} from './i18n/routes';import L from './components/L';
type It={slug:string;date:string|null;media:{path:string;thumb?:string|null;credit?:string}|null;data:Record<string,any>};
const tr=(o:any,l:Lang)=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const Z={en:{t:'News',none:'No articles yet.',back:'Back to news',nf:'Article not found.',load:'Loading…'},fr:{t:'Actualités',none:'Aucun article pour le moment.',back:'Retour aux actualités',nf:'Article introuvable.',load:'Chargement…'}};
export function NewsList({lang}:{lang:Lang}){const z=Z[lang],[l,setL]=useState<It[]|null>(()=>bootHere()?.items?.news||null);
useEffect(()=>{if(bootHere()?.items?.news)return;fetch('/api/items/news').then(r=>r.json()).then(setL).catch(()=>setL([]))},[]);
return(<main id="main" className="page"><p className="label">ICT.RTV</p><h1>{z.t}</h1>{l===null?<p>{z.load}</p>:!l.length?<p className="note">{z.none}</p>:
<div className="news">{l.map(a=>(<article key={a.slug}>{a.media&&<img src={a.media.thumb||a.media.path} alt="" loading="lazy" data-morph/>}<p className="label" suppressHydrationWarning>{[tr(a.data.category,lang),fmtDate(a.date,lang)].filter(Boolean).join(' · ')}</p>
<h2><L to={`${path('news',lang)}/${a.slug}`} morph>{tr(a.data.title,lang)}</L></h2><p>{tr(a.data.excerpt,lang)}</p></article>))}</div>}</main>)}
export function Article({lang}:{lang:Lang}){const z=Z[lang],{slug}=useParams(),initA=()=>{const b=bootHere();return b?.item&&b.item.slug===slug?b.item as It:null};
const [a,setA]=useState<It|null|false>(initA);
useEffect(()=>{if(initA())return;fetch('/api/items/news/'+slug).then(r=>r.ok?r.json():false).then(setA).catch(()=>setA(false))},[slug]);
useEffect(()=>{if(a)document.title=tr(a.data.title,lang)+' · ICT.RTV'},[a,lang]);
if(a===null)return <main className="page"><p>{z.load}</p></main>;if(!a)return <main className="page"><p>{z.nf}</p><L to={path('news',lang)}>{z.back}</L></main>;
return(<main id="main" className="page article"><L to={path('news',lang)}>← {z.back}</L><p className="label" suppressHydrationWarning>{[tr(a.data.category,lang),fmtDate(a.date,lang)].filter(Boolean).join(' · ')}</p><h1>{tr(a.data.title,lang)}</h1>
{a.media&&<figure><span className="kbw"><img src={a.media.path} alt="" data-hero/></span>{a.media.credit&&<figcaption className="label">Photo : {a.media.credit}</figcaption>}</figure>}
{tr(a.data.body,lang).split(/\n{2,}/).map((p:string,i:number)=><p key={i}>{p}</p>)}</main>)}
