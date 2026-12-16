/* Home: one long, calm scroll in nine chapters (Dec 2026).
   01 Slogan over the Production / Media split (pinned, the next chapter slides over it; since 15 Dec)
   02 Radio on air (pinned, steps through programmes) · 03 Shows (pinned, scrolls sideways) · 04 Now: events + news
   05 Podcasts (image opens with the scroll) · 06 Moments (words light up, rows drift) · 07 Team + figures
   08 End: contact, every page, then a copy of chapter 01; reaching it jumps back to the top, so the scroll never ends.
   Smooth inertia comes from Lenis (src/scroll.ts). prefers-reduced-motion: no pins, no scrubs, no loop, everything visible. */
import {useEffect,useRef,useState} from 'react';import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';
import type {Lang,PageKey} from './i18n/routes';import {path,PAGES} from './i18n/routes';import {NAV,SLOGAN} from './i18n/messages';import L from './components/L';
import type {Slot} from './slots';import Split from './Split';import {heroSlides} from './Slides';import {sideImg} from './Split';import {Video,ytId} from './Video';import {ContactInfo} from './Info';import {scrollToY} from './scroll';import {setTone,showTone,TONE} from './film';
gsap.registerPlugin(ScrollTrigger);

type It={id:number;slug:string;date:string|null;media:{path:string;credit?:string}|null;data:Record<string,any>};
type Data={shows:It[];radio:It[];news:It[];events:It[];podcasts:It[];team:It[];stats:It[];prices:Record<string,number[]>;slots:Record<string,Slot>};
const SHOWS:[string,string][]=[['Le Journal','#7833D8'],['Our Genius','#7833D8'],['Conseil étudiant','#7833D8'],['Micro-trottoir','#7833D8'],['Angle Mort','#E10600'],['YAHBAD','#FF3D8B']];
/* Copy. French = DRAFT translations, to review. Headlines marked GUESS are new wording, not from the brand book. */
const C={en:{
 kicker:'ICT University · Radio & TV',cue:'Scroll',pause:'Pause slideshow',play:'Play slideshow',open:'Open',
 ch:['Production / Media','On air','Shows','Now','Podcasts','Moments','Team','Contact'],
 radioH:['On','air'],radioNone:'Radio programmes will be presented here soon.',radioAll:'All programmes',with:'With',
 showsH:['Our','shows'],showsSub:'Six formats, one campus. Keep scrolling.',ph:'Photo to come',showsAll:'All shows',
 nowH:['What’s happening','now'],up:'Upcoming',latest:'Latest news',nowNone:'News and events will appear here as soon as they are published.',allEv:'All events',allNews:'All news',
 podH:['Listen','closely'],podNone:'The first episodes are on their way.',podAll:'All podcasts',watch:'Watch the episode',
 moH:'Moments',tag:'We capture your moments. We preserve your memories.',
 teamH:['The people behind the','mic'],teamNone:'The team will be introduced here soon.',teamAll:'Meet the team',
 svcH:['Two sides,','one station'],from:'From',quote:'Request a quote',src:'Source: ',
 endH:['Let’s make it','known'],pages:'Every page',again:'Keep scrolling, it starts again',top:'Back to the top'},
fr:{
 kicker:'ICT University · Radio & TV',cue:'Défiler',pause:'Mettre le diaporama en pause',play:'Lire le diaporama',open:'Ouvrir',
 ch:['Production / Média','À l’antenne','Émissions','En ce moment','Podcasts','Moments','Équipe','Contact'],
 radioH:['À','l’antenne'],radioNone:'Les programmes radio seront présentés ici bientôt.',radioAll:'Tous les programmes',with:'Avec',
 showsH:['Nos','émissions'],showsSub:'Six formats, un campus. Continuez à défiler.',ph:'Photo à venir',showsAll:'Toutes les émissions',
 nowH:['Ce qui se passe','maintenant'],up:'À venir',latest:'Dernières actualités',nowNone:'Les actualités et événements apparaîtront ici dès leur publication.',allEv:'Tous les événements',allNews:'Toutes les actualités',
 podH:['Écoutez','bien'],podNone:'Les premiers épisodes arrivent.',podAll:'Tous les podcasts',watch:'Voir l’épisode',
 moH:'Moments',tag:'Nous capturons vos moments. Nous préservons vos souvenirs.',
 teamH:['Les voix derrière le','micro'],teamNone:'L’équipe sera présentée ici bientôt.',teamAll:'Voir l’équipe',
 svcH:['Deux faces,','une station'],from:'À partir de',quote:'Demander un devis',src:'Source : ',
 endH:['Faisons-le','savoir'],pages:'Toutes les pages',again:'Continuez, tout recommence',top:'Retour en haut'}};

const tr=(o:any,l:Lang):string=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const loc=(l:Lang)=>l==='fr'?'fr-FR':'en-GB';
const DP=(d:string,l:Lang)=>{const x=new Date(d);return {day:x.toLocaleDateString(loc(l),{day:'2-digit'}),mon:x.toLocaleDateString(loc(l),{month:'short'}).replace('.','').toUpperCase(),yr:x.getFullYear()}};
const day=(d:string|null,l:Lang)=>d?new Date(d).toLocaleDateString(loc(l),{dateStyle:'long'}):'';
const pad=(i:number)=>String(i).padStart(2,'0');
/* Background tone per chapter (01-09): Night, then deep flat violets on radio, shows, podcasts, moments and services. GUESS on which chapters get colour. */
const TONES=[TONE.night,TONE.violet,TONE.violet,TONE.night,TONE.violetDeep,TONE.plum,TONE.night,TONE.night];
const isImg=(m:It['media'])=>!!m&&!/\.mp4$/i.test(m.path);
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

async function load():Promise<Data>{const j=(u:string,d:any)=>fetch(u).then(r=>r.ok?r.json():d).catch(()=>d);
const [radio,news,events,podcasts,team,stats,shows,prices,slots]=await Promise.all(['radio','news','events','podcasts','team','stats','shows'].map(t=>j('/api/items/'+t,[])).concat([j('/api/prices',{}),j('/api/slots',{})]));
const byId=(a:It[])=>[...a].sort((x,y)=>x.id-y.id);
return {shows,radio:byId(radio),news,events,podcasts,team:byId(team),stats:byId(stats),prices,slots}}

/* Chapter header: "02 — On air" in mono, then the headline with one violet keyword */
const Head=({n,lang,h,id}:{n:number;lang:Lang;h:[string,string]|string[];id?:string})=>(<header className="ch-head">
<p className="label"><span>{pad(n)}</span> — {C[lang].ch[n-1]}</p><h2 id={id}>{h[0]} <span className="block" data-unroll>{h[1]}</span></h2></header>);

/* 01 First screen (since 15 Dec, owner): the Production / Media split under the slogan. Each half runs its own
   slideshow: its split photo, then every other photo of the home slideshow (admin > Photos du site). */
function Hero({lang,clone,slots}:{lang:Lang;clone?:boolean;slots?:Data['slots']}){const c=C[lang],
 [paused,setPaused]=useState(()=>{try{return sessionStorage.getItem('heroPaused')==='1'}catch{return false}});
const hs=heroSlides(slots).map(x=>x.path),slides={production:[sideImg('production',slots),...hs.filter((_,i)=>i%2===0)],media:[sideImg('media',slots),...hs.filter((_,i)=>i%2===1)]};
const toggle=()=>{const p=!paused;setPaused(p);try{sessionStorage.setItem('heroPaused',p?'1':'0')}catch{}};
return(<section className={'ch ch-hero is-split'+(clone?' is-clone':'')} data-ch={clone?undefined:1} aria-hidden={clone||undefined} {...(clone?{inert:''}:{})}>
{/* owner, 15 Dec: no slogan over the split (it covered the halves); kept for screen readers and search only */}
{!clone&&<h1 className="sr">{SLOGAN.fr} {SLOGAN.en}</h1>}
<Split lang={lang} slots={slots} cls="split-hero" slides={slides} still={clone} paused={paused}/>
{!clone&&!reduced()&&<button type="button" className="hero-pp label" aria-pressed={paused} onClick={toggle}><i aria-hidden="true" className={paused?'is-play':'is-pause'}/>{paused?c.play:c.pause}</button>}</section>)}

function Radio({lang,l}:{lang:Lang;l:It[]}){const c=C[lang],first=l.find(r=>isImg(r.media));
return(<section className="ch ch-radio" data-ch={2} data-steps={l.length} aria-labelledby="h-radio">
<div className="radio-in"><div className="radio-l"><Head n={2} lang={lang} h={c.radioH} id="h-radio"/>
<p className="onair label" aria-hidden="true"><i className="live"/> ICT.RTV · <span className="radio-i">{l.length?'01':'00'}</span> / {pad(l.length)}</p>
{first&&<div className="radio-img">{l.map((r,i)=>isImg(r.media)&&<img key={r.id} src={r.media!.path} alt="" loading="lazy" data-i={i} className={i===0?'on':''}/>)}</div>}
<L to={path('radio',lang)} className="btn line">{c.radioAll}</L></div>
{l.length?<ol className="radio-list">{l.map((r,i)=>{const meta=[tr(r.data.schedule,lang),r.data.presenters?`${c.with} ${r.data.presenters}`:''].filter(Boolean).join(' · ');
return(<li key={r.id} className={i===0?'on':''} data-i={i}><span className="label">{pad(i+1)}</span><div><h3>{tr(r.data.title,lang)}</h3>{meta&&<p className="label">{meta}</p>}<p className="radio-d">{tr(r.data.description,lang)}</p></div></li>)})}</ol>
:<p className="note ch-none">{c.radioNone}</p>}</div></section>)}

const slug=(n:string)=>n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function Shows({lang,slots,items}:{lang:Lang;slots:Data['slots'];items:It[]}){const c=C[lang];
/* a card links to its show page when a published show has the same name (admin > Émissions); its photo grows into that page's hero */
const page=(n:string)=>items.find(x=>x.slug===slug(n)||slug(String(x.data.name||''))===slug(n));
return(<section className="ch ch-shows" data-ch={3} aria-labelledby="h-shows"><div className="shows-track">
<div className="shows-intro"><Head n={3} lang={lang} h={c.showsH} id="h-shows"/><p className="note">{c.showsSub}</p></div>
{SHOWS.map(([n,a],i)=>{const s=slots['home.shows.'+(i+1)],it=page(n),pic=s||(it&&isImg(it.media)?it.media!:null);
const inner=<>{pic?<div className="sc-img"><img src={pic.path} alt="" loading="lazy" data-morph/></div>:<div className="sc-img ph-tile" data-morph><span className="label">{c.ph}</span></div>}
<figcaption><span className="label">{pad(i+1)}{pic?.credit?' · '+pic.credit:''}</span><strong>{n}{it&&<span className="sc-go" aria-hidden="true"> →</span>}</strong></figcaption></>;
return(<figure key={n} className={'show-card'+(pic?' has':'')+(it?' is-link':'')} style={{borderTopColor:a}} data-card data-tone={showTone(a)}>{it?<L to={`${path('tv',lang)}/${it.slug}`} className="sc-link" morph>{inner}</L>:inner}</figure>)})}
<div className="shows-end"><L to={path('tv',lang)} className="block btn">{c.showsAll} →</L></div></div></section>)}

function Now({lang,news,events}:{lang:Lang;news:It[];events:It[]}){const c=C[lang],now=Date.now();
const up=events.filter(e=>!e.date||new Date(e.date).getTime()>=now).sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(0,3),nw=news.slice(0,3);
return(<section className="ch ch-now" data-ch={4} aria-labelledby="h-now">
{!!news.length&&<div className="mq ticker" aria-hidden="true"><div className="mq-t js" data-drift="1"><div className="mq-g">{news.slice(0,6).map(a=><span key={a.slug} className="tk-i"><i className="live"/>{tr(a.data.title,lang)}</span>)}</div><div className="mq-g">{news.slice(0,6).map(a=><span key={a.slug} className="tk-i"><i className="live"/>{tr(a.data.title,lang)}</span>)}</div></div></div>}
<Head n={4} lang={lang} h={c.nowH} id="h-now"/>
{!up.length&&!nw.length?<p className="note ch-none">{c.nowNone} <L to={path('events',lang)}>{c.allEv}</L></p>:<div className="now-grid">
{!!up.length&&<div className="now-ev"><p className="label">{c.up}</p>{up.map(e=>{const p=e.date?DP(e.date,lang):null;return(<article key={e.id} className="nev" data-rise>
{p?<p className="nev-d" aria-hidden="true"><strong>{p.day}</strong><span className="label">{p.mon} {p.yr}</span></p>:<p/>}
<div><p className="label">{e.data.location||''}</p><h3><L to={`${path('events',lang)}/${e.slug}`} morph>{tr(e.data.title,lang)}</L></h3></div>
{isImg(e.media)?<img src={e.media!.path} alt="" loading="lazy" data-morph className="nev-img"/>:<span data-morph className="nev-img ph"/>}</article>)})}
<L to={path('events',lang)} className="btn line">{c.allEv}</L></div>}
{!!nw.length&&<div className="now-news"><p className="label">{c.latest}</p>{nw.map(a=>(<article key={a.slug} className="nnw" data-rise>
<div className="nnw-img">{isImg(a.media)?<img src={a.media!.path} alt="" loading="lazy" data-morph/>:<span className="ph" data-morph/>}</div>
<p className="label">{[tr(a.data.category,lang),day(a.date,lang)].filter(Boolean).join(' · ')}</p><h3><L to={`${path('news',lang)}/${a.slug}`} morph>{tr(a.data.title,lang)}</L></h3></article>))}
<L to={path('news',lang)} className="btn line">{c.allNews}</L></div>}</div>}</section>)}

function Pods({lang,l}:{lang:Lang;l:It[]}){const c=C[lang],f=l[0],rest=l.slice(1,4);
const yt=(it:It)=>ytId(it.data.video_url);
const pic=(it:It)=>isImg(it.media)?it.media!.path:yt(it)?`https://i.ytimg.com/vi/${yt(it)}/hqdefault.jpg`:'';/* GUESS: YouTube still when no image was uploaded */
return(<section className="ch ch-pods" data-ch={5} aria-labelledby="h-pods"><Head n={5} lang={lang} h={c.podH} id="h-pods"/>
{f?<><article className="pod-big">{yt(f)?<div className="pod-frame is-vid"><Video yt={yt(f)} poster={isImg(f.media)?f.media!.path:undefined} title={tr(f.data.title,lang)} lang={lang}/></div>:<L to={path('podcasts',lang)} className="pod-link" ariaHidden><div className="pod-frame">{pic(f)?<img src={pic(f)} alt="" loading="lazy"/>:<span className="ph"/>}<span className="play" aria-hidden="true"/></div></L>}
<div className="pod-t"><p className="label">{day(f.date,lang)}</p><h3><L to={path('podcasts',lang)}>{tr(f.data.title,lang)}</L></h3><p className="note">{tr(f.data.description,lang)}</p></div></article>
{!!rest.length&&<ol className="pod-list">{rest.map((p,i)=><li key={p.id} data-rise><span className="label">{pad(i+2)}</span><L to={path('podcasts',lang)}>{tr(p.data.title,lang)}</L><span className="label">{day(p.date,lang)}</span></li>)}</ol>}</>
:<p className="note ch-none">{c.podNone}</p>}<L to={path('podcasts',lang)} className="btn line">{c.podAll}</L></section>)}

function Moments({lang,slots}:{lang:Lang;slots:Data['slots']}){const c=C[lang];
const tile=(i:number)=>{const s=slots['home.moments.'+i];return(<div key={i} className={'tile'+(s?' has':'')}>{s&&<img src={s.path} alt="" loading="lazy"/>}<span className="label">{s?(s.credit||''):c.ph}</span><strong>{pad(i)}</strong></div>)};
const row=(a:number[],rev?:boolean)=>(<div className="mq" aria-hidden="true"><div className="mq-t js" data-drift={rev?-1:1}><div className="mq-g">{a.map(tile)}</div><div className="mq-g">{a.map(tile)}</div></div></div>);
return(<section className="ch ch-moments" data-ch={6} aria-labelledby="h-mo"><div className="mo-words">
<p className="label"><span>06</span> — {c.ch[5]}</p><h2 id="h-mo" className="sr">{c.moH}</h2>
<p className="mo-tag">{c.tag.split(' ').map((w,i)=><span key={i} className="w">{w} </span>)}</p></div>
{row([1,2,3,4,5,6])}{row([7,8,9,10,11,12],true)}</section>)}

function Team({lang,l,stats}:{lang:Lang;l:It[];stats:It[]}){const c=C[lang],fig=useRef<HTMLDivElement>(null),[pic,setPic]=useState('');
useEffect(()=>{const f=fig.current;if(!f||reduced()||!matchMedia('(pointer:fine)').matches)return;const x=gsap.quickTo(f,'x',{duration:.8,ease:'expo.out'}),y=gsap.quickTo(f,'y',{duration:.8,ease:'expo.out'});
const m=(e:PointerEvent)=>{x(e.clientX+24);y(e.clientY-120)};addEventListener('pointermove',m);return()=>removeEventListener('pointermove',m)},[]);
return(<section className="ch ch-team" data-ch={7} aria-labelledby="h-team"><Head n={7} lang={lang} h={c.teamH} id="h-team"/>
{l.length?<ol className="team-list" onPointerLeave={()=>setPic('')}>{l.map((m,i)=>(<li key={m.id} data-rise onPointerEnter={()=>setPic(isImg(m.media)?m.media!.path:'')}>
<span className="label">{pad(i+1)}</span><strong>{m.data.name}</strong><span className="label">{tr(m.data.role,lang)}</span></li>))}</ol>:<p className="note ch-none">{c.teamNone}</p>}
<L to={path('team',lang)} className="btn line">{c.teamAll}</L>
{!!stats.length&&<div className="stats">{stats.map(s=><Stat key={s.id} s={s} lang={lang}/>)}</div>}
<div ref={fig} className={'tm-float'+(pic?' on':'')} aria-hidden="true">{pic&&<img src={pic} alt=""/>}</div></section>)}

function Stat({s,lang}:{s:It;lang:Lang}){const ref=useRef<HTMLSpanElement>(null),v=Number(String(s.data.value).replace(/\s/g,'').replace(',','.')),fmt=(n:number)=>new Intl.NumberFormat(loc(lang)).format(Math.round(n));
useEffect(()=>{const el=ref.current;if(!el||isNaN(v)||reduced())return;el.textContent=fmt(0);const o={n:0};
const t=gsap.to(o,{n:v,duration:1.8,ease:'expo.out',scrollTrigger:{trigger:el,start:'top 90%',once:true},onUpdate:()=>{el.textContent=fmt(o.n)}});return()=>{t.scrollTrigger?.kill();t.kill()}},[v,lang]);
return(<div className="stat"><strong><span className="sr">{(isNaN(v)?s.data.value:fmt(v))+(s.data.suffix||'')}</span><span aria-hidden="true"><span ref={ref}>{isNaN(v)?s.data.value:fmt(v)}</span>{s.data.suffix}</span></strong><p>{tr(s.data.label,lang)}</p>{s.data.source&&<p className="label">{C[lang].src}{s.data.source}</p>}</div>)}

function End({lang}:{lang:Lang}){const c=C[lang],pages=PAGES.filter(k=>k!=='home') as PageKey[];
return(<footer className="ch ch-end" data-ch={8} aria-labelledby="h-end"><Head n={8} lang={lang} h={c.endH} id="h-end"/>
<div className="end-grid"><div><ContactInfo lang={lang}/><L to={path('contact',lang)} className="block btn">{NAV[lang].contact}</L></div>
<nav aria-label={c.pages}><p className="label">{c.pages}</p><ul className="end-pages">{pages.map(k=><li key={k}><L to={path(k,lang)}>{NAV[lang][k]}</L></li>)}</ul></nav></div>
<div className="end-f"><img src="/brand/logo-block.png" alt="ICT.RTV" width="64" height="64"/><p className="label">© {new Date().getFullYear()} ICT.RTV · ICT University</p>
<button className="btn line end-top" onClick={()=>scrollToY(0,false)}>{c.top} ↑</button></div>
<p className="label end-again" aria-hidden="true">{c.again} ↓</p></footer>)}

/* Fixed chapter marker, bottom left: "04 — Now", with a 2px construction line that fills as the chapter scrolls. */
function Marker({lang}:{lang:Lang}){return(<div className="ch-mark" aria-hidden="true"><span className="label ch-mark-t">01 — {C[lang].ch[0]}</span><i className="ch-mark-l"/></div>)}

function useChapters(root:React.RefObject<HTMLElement>,ready:boolean,lang:Lang){useEffect(()=>{const el=root.current;if(!el||!ready)return;
const mm=gsap.matchMedia(el);
mm.add('(prefers-reduced-motion: no-preference)',()=>{const q=gsap.utils.selector(el),vh=()=>innerHeight;
/* 01 Slogan: pinned; chapter 02 slides over it while it settles back and dims */
const hero=q('.ch-hero:not(.is-clone)')[0] as HTMLElement;
ScrollTrigger.create({trigger:hero,start:'top top',end:'bottom top',pin:true,pinSpacing:false});
const hm=hero.querySelector('.hero-media');if(hm)gsap.to(hm,{scale:1.08,yPercent:6,ease:'none',scrollTrigger:{trigger:hero,start:'top top',end:'bottom top',scrub:true}});
const hin=hero.querySelector('.hero-in');if(hin)gsap.to(hin,{scale:.9,opacity:.2,yPercent:-6,ease:'none',scrollTrigger:{trigger:hero,start:'top top',end:'bottom top',scrub:true}});
/* violet keyword blocks unroll as each headline arrives */
q('[data-unroll]').forEach(b=>gsap.fromTo(b,{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:1.1,ease:'expo.out',scrollTrigger:{trigger:b,start:'top 85%',once:true}}));
/* 02 Radio: pinned, one programme lights up per step */
const radio=q('.ch-radio')[0] as HTMLElement,n=Number(radio.dataset.steps||0);
if(n>1){const items=[...radio.querySelectorAll<HTMLElement>('.radio-list li')],imgs=[...radio.querySelectorAll<HTMLElement>('.radio-img img')],idx=radio.querySelector('.radio-i')!;let cur=0;
ScrollTrigger.create({trigger:radio,start:'top top',end:()=>'+='+vh()*.6*n,pin:true,onUpdate:s=>{const i=Math.min(n-1,Math.floor(s.progress*n));if(i===cur)return;cur=i;
 items.forEach((li,k)=>li.classList.toggle('on',k===i));idx.textContent=pad(i+1);
 if(imgs.length){const best=imgs.filter(m=>Number(m.dataset.i)<=i).pop();imgs.forEach(m=>m.classList.toggle('on',m===best))}}})}
/* 03 Shows: pinned, the track moves sideways; each photo drifts slightly inside its frame */
const shows=q('.ch-shows')[0] as HTMLElement,track=shows.querySelector<HTMLElement>('.shows-track')!,dist=()=>Math.max(0,track.scrollWidth-innerWidth);
const side=gsap.to(track,{x:()=>-dist(),ease:'none',scrollTrigger:{trigger:shows,start:'top top',end:()=>'+='+dist(),pin:true,scrub:1,invalidateOnRefresh:true}});
shows.querySelectorAll('.sc-img img').forEach(im=>gsap.fromTo(im,{xPercent:-8},{xPercent:8,ease:'none',scrollTrigger:{trigger:im.parentElement,containerAnimation:side,start:'left right',end:'right left',scrub:true}}));
/* colour shift: while a show card crosses the middle of the screen, the background takes that show's deep tone */
shows.querySelectorAll<HTMLElement>('.show-card').forEach(card=>ScrollTrigger.create({trigger:card,containerAnimation:side,start:'left 55%',end:'right 45%',
 onToggle:t=>setTone(t.isActive?card.dataset.tone!:TONE.violet)}));
/* rows that rise with the scroll (scrubbed, so they follow the hand) */
q('[data-rise]').forEach(r=>gsap.fromTo(r,{y:70,opacity:0},{y:0,opacity:1,ease:'none',scrollTrigger:{trigger:r,start:'top 98%',end:'top 70%',scrub:1}}));
/* 05 Podcasts: the frame opens from a narrow window to full width */
const pf=q('.pod-frame')[0];if(pf){gsap.fromTo(pf,{clipPath:'inset(12% 18% 12% 18%)'},{clipPath:'inset(0% 0% 0% 0%)',ease:'none',scrollTrigger:{trigger:pf,start:'top 90%',end:'center 55%',scrub:1}});
 const im=pf.querySelector('img');if(im)gsap.fromTo(im,{scale:1.25},{scale:1,ease:'none',scrollTrigger:{trigger:pf,start:'top 90%',end:'bottom 30%',scrub:1}})}
/* 06 Moments: pinned briefly, the tagline lights up word by word */
const mo=q('.mo-words')[0] as HTMLElement;
gsap.fromTo(mo.querySelectorAll('.w'),{opacity:.14},{opacity:1,stagger:.1,ease:'none',scrollTrigger:{trigger:mo,start:'top top',end:'+=90%',pin:true,scrub:1}});
/* marquees: steady drift; scrolling speeds them up in the scroll direction, then they settle back */
const drifts=q('.mq-t.js').map(t=>{const d=Number((t as HTMLElement).dataset.drift||1);const tw=gsap.fromTo(t,{xPercent:d>0?0:-50},{xPercent:d>0?-50:0,duration:innerWidth<700?40:55,ease:'none',repeat:-1});return {tw,d}});
/* 06 Moments rows can be dragged sideways with the mouse (the cursor says "Drag"); touch keeps scrolling the page */
(q('.ch-moments .mq') as HTMLElement[]).forEach(m=>{const t=m.querySelector<HTMLElement>('.mq-t.js'),d=drifts.find(x=>x.tw.targets()[0]===t);if(!t||!d)return;let x0=0,p0=0,id=-1;
 m.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;id=e.pointerId;x0=e.clientX;p0=d.tw.progress();d.tw.pause();m.setPointerCapture(id);m.classList.add('is-drag')});
 m.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const w=t.scrollWidth/2||1,dx=(e.clientX-x0)/w;d.tw.progress(gsap.utils.wrap(0,1,p0+(d.d>0?-dx:dx)))});
 const up=(e:PointerEvent)=>{if(e.pointerId!==id)return;id=-1;d.tw.play();m.classList.remove('is-drag')};m.addEventListener('pointerup',up);m.addEventListener('pointercancel',up)});
ScrollTrigger.create({start:0,end:'max',onUpdate:s=>{const v=s.getVelocity(),k=gsap.utils.clamp(-4,4,v/600);drifts.forEach(({tw})=>{gsap.to(tw,{timeScale:1+Math.abs(k)*1.5,duration:.3,overwrite:true});gsap.to(tw,{timeScale:1,duration:1.6,delay:.3,ease:'power2.out'})})}});
/* 08 Services: a construction line draws under each row */
q('.svc-line').forEach(ln=>gsap.fromTo(ln,{scaleX:0},{scaleX:1,ease:'none',scrollTrigger:{trigger:ln,start:'top 95%',end:'top 65%',scrub:1}}));
/* Chapter marker */
const mark=document.querySelector<HTMLElement>('.ch-mark-t'),line=document.querySelector<HTMLElement>('.ch-mark-l');
q('[data-ch]').forEach(s=>{const i=Number((s as HTMLElement).dataset.ch);ScrollTrigger.create({trigger:s,start:'top 55%',end:'bottom 55%',
 onToggle:t=>{if(!t.isActive)return;if(mark)mark.textContent=pad(i)+' — '+C[lang].ch[i-1];setTone(TONES[i-1])},onUpdate:t=>{if(line)line.style.transform=`scaleX(${t.progress})`}})});
/* 09 Endless: the copy of chapter 01 sits after the footer; once it fills the screen we are back at the top */
const clone=q('.is-clone')[0];let looping=false;
ScrollTrigger.create({trigger:clone,start:'top 2px',onEnter:()=>{if(looping)return;looping=true;scrollToY(0);ScrollTrigger.update();requestAnimationFrame(()=>{looping=false})}});
/* late layout changes (fonts, images) */
const refresh=()=>ScrollTrigger.refresh();document.fonts?.ready.then(refresh);el.querySelectorAll('img').forEach(im=>{if(!(im as HTMLImageElement).complete)im.addEventListener('load',refresh,{once:true})});
requestAnimationFrame(refresh)});
return()=>mm.revert()},[ready,lang])}

export default function Home({lang}:{lang:Lang}){const [d,setD]=useState<Data|null>(null),root=useRef<HTMLElement>(null);
useEffect(()=>{let live=true;load().then(x=>{if(live)setD(x)});return()=>{live=false}},[]);
useChapters(root,!!d,lang);
return(<main id="main" ref={root} className="home">
<Hero lang={lang} slots={d?.slots}/>
{d&&<><Radio lang={lang} l={d.radio.slice(0,6)}/><Shows lang={lang} slots={d.slots} items={d.shows}/><Now lang={lang} news={d.news} events={d.events}/>
<Pods lang={lang} l={d.podcasts}/><Moments lang={lang} slots={d.slots}/><Team lang={lang} l={d.team} stats={d.stats}/>
<End lang={lang}/>{!reduced()&&<Hero lang={lang} slots={d.slots} clone/>}<Marker lang={lang}/></>}</main>)}
