import {useEffect,useState} from 'react';import {useParams} from 'react-router-dom';import {bootHere,type BootAuthor} from './boot';import {fmtDate} from './data/dates';import type {Lang} from './i18n/routes';import {path,authorPath} from './i18n/routes';import {NAV} from './i18n/messages';import L from './components/L';import Breadcrumb,{crumbLabel} from './components/Breadcrumb';import NotFound from './components/NotFound';import ArticleBody from './components/ArticleBody';import {completeIn} from './i18n/translation';
type It={id?:number;slug:string;date:string|null;updated_at?:string|null;media:{path:string;thumb?:string|null;credit?:string}|null;data:Record<string,any>;author?:BootAuthor};
const tr=(o:any,l:Lang)=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const Z={en:{t:'News',none:'No articles yet.',back:'Back to news',nf:'Article not found.',load:'Loading…'},fr:{t:'Actualités',none:'Aucun article pour le moment.',back:'Retour aux actualités',nf:'Article introuvable.',load:'Chargement…'}};
const srcs=(d:any):{name:string;title:string;url:string;date:string}[]=>Array.isArray(d?.sources)?d.sources.map((s:any)=>({name:String(s?.name||''),title:String(s?.title||''),url:String(s?.url||''),date:String(s?.date||'')})).filter((s:{name:string;title:string;url:string;date:string})=>s.name||s.title||s.url||s.date):[];
export function NewsList({lang}:{lang:Lang}){const z=Z[lang],[l,setL]=useState<It[]|null>(()=>bootHere()?.items?.news||null);
useEffect(()=>{if(bootHere()?.items?.news)return;fetch('/api/items/news').then(r=>r.json()).then(setL).catch(()=>setL([]))},[]);
return(<main id="main" className="page"><Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].news}]}/><p className="label">ICT.RTV</p><h1>{z.t}</h1>{l===null?<p>{z.load}</p>:!l.length?<p className="note">{z.none}</p>:
<div className="news">{l.map(a=>(<article key={a.slug}>{a.media&&<img src={a.media.thumb||a.media.path} alt={tr(a.data.title,lang)} loading="lazy" data-morph/>}<p className="label" suppressHydrationWarning>{[tr(a.data.category,lang),fmtDate(a.date,lang)].filter(Boolean).join(' · ')}</p>
<h2><L to={`${path('news',lang)}/${a.slug}`} morph>{tr(a.data.title,lang)}</L></h2><p>{tr(a.data.excerpt,lang)}</p></article>))}</div>}</main>)}
export function Article({lang}:{lang:Lang}){const z=Z[lang],{slug}=useParams(),initA=()=>{const b=bootHere();return b?.item&&b.item.slug===slug?b.item as It:null};
const [a,setA]=useState<It|null|false>(initA);
useEffect(()=>{if(initA())return;fetch('/api/items/news/'+slug).then(r=>r.ok?r.json():false).then(setA).catch(()=>setA(false))},[slug]);
useEffect(()=>{if(a)document.title=tr(a.data.title,lang)+' · ICT.RTV'},[a,lang]);
if(a===null)return <main className="page"><p>{z.load}</p></main>;if(!a)return <NotFound lang={lang}/>;
/* The EN article page exists only when the English version is complete (FR required, EN optional). */
if(lang==='en'&&!completeIn(a.data,['title','body'],'en'))return <NotFound lang={lang}/>;
const title=tr(a.data.title,lang),alt=tr(a.data.image_alt,lang)||title,author=a.author||{slug:'redaction-ictrtv',name:lang==='fr'?'Rédaction ICT.RTV':'ICT.RTV Editorial Team'};
const sources=srcs(a.data),pub=fmtDate(a.date,lang),mod=a.updated_at?fmtDate(a.updated_at,lang):'';
return(<main id="main" className="page article">
<Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].news,to:path('news',lang)},{name:title}]}/>
<p className="art-back"><L to={path('news',lang)}>← {z.back}</L></p>
<p className="label" suppressHydrationWarning>{[tr(a.data.category,lang),pub].filter(Boolean).join(' · ')}</p>
<h1>{title}</h1>
{tr(a.data.excerpt,lang)&&<p className="lead art-lead">{tr(a.data.excerpt,lang)}</p>}
<p className="art-byline" suppressHydrationWarning>{lang==='fr'?'Par':'By'} <L to={authorPath(lang,author.slug)}>{author.name}</L>{mod&&mod!==pub?<> · {lang==='fr'?'Mis à jour le':'Updated'} {mod}</>:null}</p>
{a.media&&<figure><span className="kbw"><img src={a.media.path} alt={alt} data-hero/></span>{a.media.credit&&<figcaption className="label">Photo : {a.media.credit}</figcaption>}</figure>}
<ArticleBody data={a.data} lang={lang}/>
{sources.length>0&&<section className="art-sources" aria-labelledby="src-h"><h2 id="src-h" className="label">{lang==='fr'?'Sources':'Sources'}</h2><ul>{sources.map((s,i)=><li key={i}><strong>{s.name||s.title}</strong>{s.name&&s.title?<> — {s.title}</>:null}{s.date?<span className="label"> · {s.date}</span>:null}{s.url?<> · <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{lang==='fr'?'consulter la source':'view source'} ↗</a></>:null}</li>)}</ul></section>}
</main>)}
type AuthorData={author:BootAuthor;items:It[]};
export function AuthorPage({lang}:{lang:Lang}){const {slug}=useParams();const init=()=>{const p=bootHere()?.authorPage;return p&&p.author.slug===slug?p as AuthorData:null};
const [d,setD]=useState<AuthorData|null|false>(init);
useEffect(()=>{if(init())return;fetch('/api/authors/'+encodeURIComponent(slug||'')).then(r=>r.ok?r.json():false).then(setD).catch(()=>setD(false))},[slug]);
useEffect(()=>{if(d)document.title=`${d.author.name} · ${lang==='fr'?'Auteur':'Author'} · ICT.RTV`},[d,lang]);
if(d===null)return <main className="page"><p>{lang==='fr'?'Chargement…':'Loading…'}</p></main>;
if(!d)return <NotFound lang={lang}/>;
const {author,items}=d,role=tr(author.role||{},lang),bio=tr(author.bio||{},lang),teamLabel=NAV[lang].team,here=lang==='fr'?'Auteurs':'Authors';
return(<main id="main" className="page author-page">
<Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:teamLabel,to:path('team',lang)},{name:author.name}]}/>
<p className="label">{here}</p>
<div className="author-head">
 {author.media&&<figure className="author-ph"><img src={author.media.thumb||author.media.path} alt={author.name} loading="lazy"/></figure>}
 <div><h1>{author.name}</h1>{role&&<p className="label author-role">{role}</p>}{bio&&bio.split(/\n{2,}/).map((p:string,i:number)=><p key={i} className="author-bio">{p}</p>)}</div>
</div>
<h2 className="sub">{lang==='fr'?'Articles publiés':'Published articles'}</h2>
<div className="news">{items.map(a=>(<article key={a.slug}>{a.media&&<img src={a.media.thumb||a.media.path} alt={tr(a.data.title,lang)} loading="lazy" data-morph/>}<p className="label" suppressHydrationWarning>{[tr(a.data.category,lang),fmtDate(a.date,lang)].filter(Boolean).join(' · ')}</p><h2><L to={`${path('news',lang)}/${a.slug}`} morph>{tr(a.data.title,lang)}</L></h2><p>{tr(a.data.excerpt,lang)}</p></article>))}</div>
</main>)}
