/* Actualités (liste magazine) et Article (lecture immersive), refonte décembre 2026 à partir des maquettes
   Main/Mobile/Article/ArticleMobile adaptées à la charte ICT.RTV :
   - Liste : rubriques filtrables, « À la une » (article épinglé ou dernier publié), « En images » (articles marqués),
     « Dernières publications » avec « Voir plus », « Les plus lus » (compteur de lectures réel), « Nos émissions ».
   - Article : rubrique, titre, signature auteur/date/temps de lecture, partage (WhatsApp, Facebook, X, copier le lien),
     couverture + crédit, chapeau, corps enrichi, tags, sources, « À lire aussi », « Continuer la lecture », progression.
   Les URL, le SSR (données #ict-init) et la règle FR obligatoire / EN complète seulement sont conservés. */
import {useEffect,useMemo,useRef,useState} from 'react';import {Navigate,useParams} from 'react-router-dom';
import {bootHere,type BootAuthor} from './boot';import {fmtDate} from './data/dates';
import type {Lang} from './i18n/routes';import {path,authorPath} from './i18n/routes';import {NAV} from './i18n/messages';
import L from './components/L';import AdSlot from './components/AdSlot';import Breadcrumb,{crumbLabel} from './components/Breadcrumb';import NotFound from './components/NotFound';import ArticleBody from './components/ArticleBody';
import {completeIn} from './i18n/translation';

type It={id?:number;slug:string;date:string|null;updated_at?:string|null;media:{path:string;thumb?:string|null;credit?:string;srcset?:string}|null;data:Record<string,any>;author?:BootAuthor;reading?:{fr:number;en:number};views?:number;enReady?:boolean};
const tr=(o:any,l:Lang)=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const Z={
 fr:{t:'Actualités',kicker:'Journal ICT.RTV',lead:'À la une',images:'En images',latest:'Dernières publications',more:'Voir plus',popular:'Les plus lus',shows:'Nos émissions',show:'Émission',all:'Tout',filter:'Rubriques',none:'Aucun article pour le moment.',noMatch:'Aucun article dans cette rubrique pour le moment.',load:'Chargement.',back:'Retour aux actualités',nf:'Article introuvable.',share:'Partager',wa:'WhatsApp',fb:'Facebook',x:'X',copy:'Copier le lien',copied:'Lien copié',by:'Par',min:'min de lecture',updated:'Mis à jour le',sources:'Sources',related:'À lire aussi',moreRead:'Continuer la lecture',view:'consulter la source',photo:'Photo',emptyLead:'Les prochains articles publiés apparaîtront ici.'},
 en:{t:'News',kicker:'ICT.RTV Journal',lead:'Top stories',images:'In pictures',latest:'Latest stories',more:'Show more',popular:'Most read',shows:'Our shows',show:'Show',all:'All',filter:'Sections',none:'No articles yet.',noMatch:'No articles in this section yet.',load:'Loading.',back:'Back to news',nf:'Article not found.',share:'Share',wa:'WhatsApp',fb:'Facebook',x:'X',copy:'Copy link',copied:'Link copied',by:'By',min:'min read',updated:'Updated',sources:'Sources',related:'Read next',moreRead:'Keep reading',view:'view source',photo:'Photo',emptyLead:'Upcoming stories will appear here.'},
} as const;
const srcs=(d:any):{name:string;title:string;url:string;date:string}[]=>Array.isArray(d?.sources)?d.sources.map((s:any)=>({name:String(s?.name||''),title:String(s?.title||''),url:String(s?.url||''),date:String(s?.date||'')})).filter((s:{name:string;title:string;url:string;date:string})=>s.name||s.title||s.url||s.date):[];
const tagsOf=(d:any):string[]=>Array.isArray(d?.tags)?d.tags.map((x:any)=>String(x||'').trim()).filter(Boolean):[];
const catOf=(it:It,l:Lang)=>tr(it.data?.category,l).trim();
const plainText=(s:string)=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/\s+/g,' ').trim();
const readingOf=(it:It,l:Lang)=>{const r=it.reading?.[l]||it.reading?.[l==='en'?'fr':'en'];if(r)return r;
 const raw=typeof it.data?.body==='string'?it.data.body:(it.data?.body?.[l]||it.data?.body?.[l==='en'?'fr':'en']||'');
 const t=plainText(raw);return Math.max(1,Math.ceil((t?t.split(' ').length:0)/200))};
const enOk=(it:It)=>typeof it.enReady==='boolean'?it.enReady:completeIn(it.data,['title','body'],'en');
const visibleFor=(list:It[],l:Lang)=>l==='en'?list.filter(enOk):list;
const altOf=(it:It,l:Lang)=>tr(it.data?.image_alt,l)||tr(it.data?.title,l);

function Thumb({it,lang}:{it:It;lang:Lang}){const src=it.media?.thumb||it.media?.path;
 return src?<img src={src} alt={altOf(it,lang)} loading="lazy" decoding="async" data-morph/>:<span className="np-ph" aria-hidden="true"><span className="dot"/></span>}
function Meta({it,lang}:{it:It;lang:Lang}){const cat=catOf(it,lang),d=fmtDate(it.date,lang);
 return <span className="np-meta">{cat&&<span className="np-cat">{cat}</span>}{cat&&d&&<span aria-hidden="true">·</span>}{d&&<time dateTime={it.date||undefined} suppressHydrationWarning>{d}</time>}</span>}
function Card({it,lang,className=''}:{it:It;lang:Lang;className?:string}){const title=tr(it.data.title,lang),to=`${path('news',lang)}/${it.slug}`;
 return <article className={'np-card '+className} data-card>
  <L to={to} morph className="np-card-a">
   <span className="np-card-ph"><span className="kbw"><Thumb it={it} lang={lang}/></span></span>
   <span className="np-card-b"><Meta it={it} lang={lang}/><h3 className="np-card-t">{title}</h3></span>
  </L>
 </article>}
function LeadCard({it,lang}:{it:It;lang:Lang}){const z=Z[lang],title=tr(it.data.title,lang),to=`${path('news',lang)}/${it.slug}`,cat=catOf(it,lang),excerpt=tr(it.data.excerpt,lang);
 const author=it.author?.name||(lang==='fr'?'Rédaction ICT.RTV':'ICT.RTV Editorial Team'),read=readingOf(it,lang),d=fmtDate(it.date,lang);
 return <article className="np-card np-lead-main" data-card>
  <L to={to} morph className="np-lead-a">
   <span className="np-lead-ph"><span className="kbw"><Thumb it={it} lang={lang}/></span>{cat&&<span className="np-badge">{cat}</span>}</span>
   <span className="np-lead-b">
    <span className="np-meta"><span>{z.by} {author}</span><span aria-hidden="true">·</span>{d&&<time dateTime={it.date||undefined} suppressHydrationWarning>{d}</time>}<span aria-hidden="true">·</span><span>{read} {z.min}</span></span>
    <h2 className="np-lead-t">{title}</h2>
    {excerpt&&<span className="np-lead-x">{excerpt}</span>}
   </span>
  </L>
 </article>}

function Share({title,lang}:{title:string;lang:Lang}){const z=Z[lang],[copied,setCopied]=useState(false);
 const url=()=>typeof location!=='undefined'?location.href:'';
 const open=(href:string)=>{if(typeof window!=='undefined')window.open(href,'_blank','noopener,noreferrer')};
 const wa=()=>open('https://wa.me/?text='+encodeURIComponent(title+' '+url()));
 const fb=()=>open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url()));
 const x=()=>open('https://twitter.com/intent/tweet?url='+encodeURIComponent(url())+'&text='+encodeURIComponent(title));
 const copy=async()=>{const u=url();let ok=false;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(u);ok=true}}catch{}
  if(!ok){try{const t=document.createElement('textarea');t.value=u;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();ok=document.execCommand('copy');t.remove()}catch{}}
  if(ok){setCopied(true);setTimeout(()=>setCopied(false),2200)}};
 return <div className="ap-share" role="group" aria-label={z.share}>
  <span className="label">{z.share}</span>
  <button type="button" className="ap-sbtn" onClick={wa}>{z.wa}</button>
  <button type="button" className="ap-sbtn" onClick={fb}>{z.fb}</button>
  <button type="button" className="ap-sbtn" onClick={x}>{z.x}</button>
  <button type="button" className="ap-sbtn" data-copied={copied} onClick={copy} aria-live="polite">{copied?z.copied:z.copy}</button>
 </div>}

function Shows({shows,lang}:{shows:It[];lang:Lang}){const z=Z[lang];if(!shows.length)return null;
 return <section className="np-shows" aria-labelledby="np-shows-h"><h2 id="np-shows-h">{z.shows}</h2>
  <div className="np-shows-g">{shows.map(s=><L key={s.slug} to={`${path('tv',lang)}/${s.slug}`} className="np-show"><span className="label">{z.show}</span><strong>{tr(s.data.name,lang)||s.slug}</strong></L>)}</div>
 </section>}

export function NewsList({lang}:{lang:Lang}){const z=Z[lang];
 const [list,setList]=useState<It[]|null>(()=>bootHere()?.items?.news||null);
 const [shows,setShows]=useState<It[]>(()=>bootHere()?.items?.shows||[]);
 const [cat,setCat]=useState(''),[count,setCount]=useState(6);
 useEffect(()=>{if(bootHere()?.items?.news)return;fetch('/api/items/news').then(r=>r.json()).then(setList).catch(()=>setList([]))},[]);
 useEffect(()=>{if(bootHere()?.items?.shows)return;fetch('/api/items/shows').then(r=>r.ok?r.json():[]).then(setShows).catch(()=>{})},[]);
 useEffect(()=>{setCount(6)},[cat,lang]);
 const visible=useMemo(()=>visibleFor(list||[],lang),[list,lang]);
 const cats=useMemo(()=>{const out:string[]=[];for(const it of visible){const c=catOf(it,lang);if(c&&!out.includes(c))out.push(c)}return out},[visible,lang]);
 useEffect(()=>{if(cat&&!cats.includes(cat))setCat('')},[cats,cat]);
 const filtered=useMemo(()=>cat?visible.filter(it=>catOf(it,lang)===cat):visible,[visible,cat,lang]);
 const leadAndSide=useMemo(()=>{const pinned=filtered.filter(it=>it.data?.featured);const pool=pinned.length?pinned:filtered;
  const lead=pool[0]||null;if(!lead)return {lead:null,side:[]};
  const seen=new Set([lead.slug]);const side:It[]=[];
  for(const it of [...pool.slice(1),...filtered]){if(side.length>=4)break;if(seen.has(it.slug))continue;seen.add(it.slug);side.push(it)}
  return {lead,side}},[filtered]);
 const images=useMemo(()=>filtered.filter(it=>it.data?.photo).slice(0,8),[filtered]);
 const popular=useMemo(()=>filtered.filter(it=>(it.views||0)>0).sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,4),[filtered]);
 const shown=filtered.slice(0,count);

 return(<main id="main" className="page news-page"><div className="np-wrap">
  <Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].news}]}/>
  <header className="np-head"><div><p className="label">{z.kicker}</p><h1>{z.t}</h1></div>
   <p className="np-count note" suppressHydrationWarning>{visible.length} {lang==='fr'?(visible.length>1?'articles publiés':'article publié'):(visible.length===1?'published story':'published stories')}</p></header>
  {cats.length>1&&<nav className="np-cats" aria-label={z.filter}>{[{v:'',l:z.all},...cats.map(c=>({v:c,l:c}))].map(x=><button key={x.v||'all'} type="button" className="np-pill" aria-pressed={cat===x.v} onClick={()=>setCat(x.v)}>{x.l}</button>)}</nav>}
  {list===null?<p className="note">{z.load}</p>:!visible.length?<section className="np-empty"><h2>{z.none}</h2><p className="note">{z.emptyLead}</p></section>:<>
   {leadAndSide.lead&&<section className="np-lead" aria-label={z.lead}>
    <LeadCard it={leadAndSide.lead} lang={lang}/>
    {leadAndSide.side.length>0&&<div className="np-side">{leadAndSide.side.map(it=><Card key={it.slug} it={it} lang={lang} className="np-side-card"/>)}</div>}
   </section>}
   {images.length>0&&<section className="np-images-sec" aria-labelledby="np-images-h">
    <div className="np-sec-head"><h2 id="np-images-h">{z.images}</h2></div>
    <div className="np-images">{images.map(it=><Card key={it.slug} it={it} lang={lang} className="np-img-card"/>)}</div>
   </section>}
   <AdSlot name="newsList" lang={lang}/>
   <div className={'np-cols'+(popular.length?' with-aside':'')}>
    <section className="np-latest" aria-labelledby="np-latest-h" id="np-latest">
     <div className="np-sec-head"><h2 id="np-latest-h">{z.latest}</h2></div>
     {!shown.length?<p className="note np-nomatch">{z.noMatch}</p>:<div className="np-grid np-latest-grid">{shown.map(it=><Card key={it.slug} it={it} lang={lang} className="np-latest-card"/>)}</div>}
     {filtered.length>count&&<div className="np-more"><button type="button" className="btn line" onClick={()=>setCount(c=>c+6)} aria-controls="np-latest">{z.more}</button></div>}
    </section>
    {popular.length>0&&<aside className="np-aside"><section className="np-pop" aria-labelledby="np-pop-h"><h2 id="np-pop-h">{z.popular}</h2>
     <ol>{popular.map(it=><li key={it.slug}><L to={`${path('news',lang)}/${it.slug}`}>{tr(it.data.title,lang)}</L></li>)}</ol>
    </section></aside>}
   </div>
   <Shows shows={shows} lang={lang}/>
  </>}
 </div></main>)}

export function Article({lang}:{lang:Lang}){const z=Z[lang],{slug}=useParams();
 const initA=()=>{const b=bootHere();return b?.item&&b.item.slug===slug?b.item as It:null};
 const [a,setA]=useState<It|null|false>(initA);
 const [list,setList]=useState<It[]|null>(()=>bootHere()?.items?.news||null);
 const artRef=useRef<HTMLElement|null>(null),barRef=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{if(initA())return;fetch('/api/items/news/'+slug).then(r=>r.ok?r.json():false).then(setA).catch(()=>setA(false))},[slug]);
 useEffect(()=>{if(list!==null||a===false)return;fetch('/api/items/news').then(r=>r.ok?r.json():[]).then(setList).catch(()=>setList([]))},[a,list,slug]);
 useEffect(()=>{if(a)document.title=tr(a.data.title,lang)+' – ICT.RTV'},[a,lang]);
 /* Compteur de lectures réel (une fois par article et par session de navigateur). */
 useEffect(()=>{if(!a||!slug)return;try{if(sessionStorage.getItem('ict-v:'+slug))return;sessionStorage.setItem('ict-v:'+slug,'1')}catch{}
  fetch('/api/items/news/'+encodeURIComponent(slug)+'/view',{method:'POST'}).catch(()=>{})},[a,slug]);
 /* Fine barre de progression de lecture (ligne de construction violette, en haut de l'écran). */
 useEffect(()=>{const el=artRef.current;if(!el)return;let raf=0;
  const upd=()=>{raf=0;const r=el.getBoundingClientRect(),vh=window.innerHeight,total=r.height-vh*.35;const p=total>0?Math.max(0,Math.min(1,(-r.top+vh*.15)/total)):0;if(barRef.current)barRef.current.style.transform='scaleX('+p+')'};
  const on=()=>{if(!raf)raf=requestAnimationFrame(upd)};upd();addEventListener('scroll',on,{passive:true});addEventListener('resize',on);
  return()=>{removeEventListener('scroll',on);removeEventListener('resize',on);if(raf)cancelAnimationFrame(raf)}},[a]);
 if(a===null)return <main className="page"><p>{z.load}</p></main>;if(!a)return <NotFound lang={lang}/>;
 /* La page EN n'existe que si la version anglaise est complète (FR obligatoire, EN facultatif). */
 if(lang==='en'&&!enOk(a))return <Navigate to={path('news',lang)} replace/>;
 const title=tr(a.data.title,lang),alt=tr(a.data.image_alt,lang)||title,author=a.author||{slug:'redaction-ictrtv',name:lang==='fr'?'Rédaction ICT.RTV':'ICT.RTV Editorial Team'};
 const cat=catOf(a,lang),sources=srcs(a.data),tags=tagsOf(a.data),excerpt=tr(a.data.excerpt,lang),pub=fmtDate(a.date,lang),mod=a.updated_at?fmtDate(a.updated_at,lang):'',read=readingOf(a,lang);
 const all=visibleFor(list||[],lang),others=all.filter(x=>x.slug!==a.slug);
 const byDate=(x:It,y:It)=>String(y.date||'').localeCompare(String(x.date||''));
 const related=[...others].sort((x,y)=>{const xc=catOf(x,lang)===cat?1:0,yc=catOf(y,lang)===cat?1:0;return yc-xc||byDate(x,y)}).slice(0,3);
 let keep=[...others].filter(x=>!related.some(r=>r.slug===x.slug)).sort(byDate).slice(0,4);
 if(keep.length<2)keep=[...others].sort(byDate).slice(0,4);

 return(<>
  <div className="ap-progress" ref={barRef} aria-hidden="true"/>
  <main id="main" className="page ap"><div className="ap-wrap">
   <Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].news,to:path('news',lang)},{name:title}]}/>
   <div className="ap-cols">
    <article className="ap-main" ref={artRef}>
     {cat&&<div className="ap-kicker"><span className="ap-cat">{cat}</span></div>}
     <h1>{title}</h1>
     <div className="ap-meta">
      <p className="ap-byline" suppressHydrationWarning>{z.by} <L to={authorPath(lang,author.slug)}>{author.name}</L><span aria-hidden="true"> · </span><time dateTime={a.date||undefined}>{pub}</time><span aria-hidden="true"> · </span>{read} {z.min}{mod&&mod!==pub?<><span aria-hidden="true"> · </span>{z.updated} {mod}</>:null}</p>
      <div className="ap-share-top"><Share title={title} lang={lang}/></div>
     </div>
     {a.media&&<figure className="ap-figure"><span className="kbw"><img src={a.media.path} srcSet={a.media.srcset||undefined} sizes={a.media.srcset?'(max-width: 1000px) 100vw, 1000px':undefined} alt={alt} data-hero/></span>{a.media.credit&&<figcaption>{z.photo} : {a.media.credit}</figcaption>}</figure>}
     {excerpt&&<p className="ap-chapo">{excerpt}</p>}
     <ArticleBody data={a.data} lang={lang}/>
     <AdSlot key={a.slug} name="newsArticle" lang={lang}/>
     {tags.length>0&&<ul className="ap-tags" aria-label={lang==='fr'?'Mots-clés':'Tags'}>{tags.map(t=><li key={t} className="ap-tag">{t}</li>)}</ul>}
     <div className="ap-share-b"><Share title={title} lang={lang}/></div>
     {sources.length>0&&<section className="ap-sources" aria-labelledby="src-h"><h2 id="src-h">{z.sources}</h2><ol>{sources.map((s,i)=><li key={i}>{s.name||s.title?<strong>{s.name||s.title}</strong>:null}{s.name&&s.title?<> — {s.title}</>:null}{s.date?<span className="note"> · {s.date}</span>:null}{s.url?<> · <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{z.view} ↗</a></>:null}</li>)}</ol></section>}
    </article>
    {related.length>0&&<aside className="ap-aside"><section className="ap-rel" aria-labelledby="ap-rel-h"><h2 id="ap-rel-h">{z.related}</h2>
     <ul>{related.map(it=><li key={it.slug}><L to={`${path('news',lang)}/${it.slug}`}><span className="ap-rel-ph"><span className="kbw"><Thumb it={it} lang={lang}/></span></span><span><strong>{tr(it.data.title,lang)}</strong><Meta it={it} lang={lang}/></span></L></li>)}</ul>
    </section></aside>}
   </div>
   {keep.length>0&&<section className="ap-more" aria-labelledby="ap-more-h"><h2 id="ap-more-h">{z.moreRead}</h2>
    <div className="ap-more-g">{keep.map(it=><Card key={it.slug} it={it} lang={lang} className="ap-more-card"/>)}</div>
   </section>}
  </div></main>
 </>)}

type AuthorData={author:BootAuthor;items:It[]};
export function AuthorPage({lang}:{lang:Lang}){const {slug}=useParams();const init=()=>{const p=bootHere()?.authorPage;return p&&p.author.slug===slug?p as AuthorData:null};
 const [d,setD]=useState<AuthorData|null|false>(init);
 useEffect(()=>{if(init())return;fetch('/api/authors/'+encodeURIComponent(slug||'')).then(r=>r.ok?r.json():false).then(setD).catch(()=>setD(false))},[slug]);
 useEffect(()=>{if(d)document.title=`${d.author.name} – ${lang==='fr'?'Auteur':'Author'} – ICT.RTV`},[d,lang]);
 if(d===null)return <main className="page"><p>{lang==='fr'?'Chargement.':'Loading.'}</p></main>;
 if(!d)return <NotFound lang={lang}/>;
 const {author,items}=d,role=tr(author.role||{},lang),bio=tr(author.bio||{},lang),teamLabel=NAV[lang].team,here=lang==='fr'?'Auteurs':'Authors',list=visibleFor(items,lang);
 return(<main id="main" className="page author-page">
  <Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:teamLabel,to:path('team',lang)},{name:author.name}]}/>
  <p className="label">{here}</p>
  <div className="author-head">
   {author.media&&<figure className="author-ph"><img src={author.media.thumb||author.media.path} alt={author.name} loading="lazy"/></figure>}
   <div><h1>{author.name}</h1>{role&&<p className="label author-role">{role}</p>}{bio&&bio.split(/\n{2,}/).map((p:string,i:number)=><p key={i} className="author-bio">{p}</p>)}</div>
  </div>
  <h2 className="sub">{lang==='fr'?'Articles publiés':'Published articles'}</h2>
  {list.length?<div className="np-grid">{list.map(it=><Card key={it.slug} it={it} lang={lang}/>)}</div>:<p className="note">{lang==='fr'?'Aucun article pour le moment.':'No articles yet.'}</p>}
 </main>)}
