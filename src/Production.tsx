/* Production — ICT.RTV Creative Production & Communication Studio (Dec 2026 brief).
   One long editorial page: hero, about, five services (each with its dedicated detail page), Event Coverage with
   expandable starting prices, creative packages + custom option, Community Management, filterable portfolio,
   strengths and final call to action, closing on the Media panel (the other side).
   Images: admin slots when filled, otherwise the WebP examples in /production (stock photography from Nappy.co,
   labelled as sample visuals). Prices: /api/prices (editable in the admin), falling back to DEFAULTS.
   prefers-reduced-motion: no parallax, no reveals; the video intro and the dot-grid wave are handled elsewhere. */
import {useEffect,useMemo,useRef,useState} from 'react';import {useParams} from 'react-router-dom';
import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';import {bindScrollTriggers} from './scroll';
import type {Lang} from './i18n/routes';import {path} from './i18n/routes';
import L from './components/L';import Breadcrumb,{crumbLabel} from './components/Breadcrumb';import {NAV} from './i18n/messages';import {useSlots,type Slot,Pic} from './slots';import {useReveal} from './reveal';
import {CATS,DEFAULTS,fcfaFull} from './data/services';import {usePrices} from './data/prices';
import {P_EVENT_TYPES,P_WORK,pick,type ProdService,type EventOpt,type Pack} from './data/production';
import {useProdContent,type LocalUI,type ProdContent} from './data/prodContent';
import {Other} from './Sides';
gsap.registerPlugin(ScrollTrigger);bindScrollTriggers(ScrollTrigger.update);
type UI=LocalUI;
const reduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const pad=(n:number)=>String(n).padStart(2,'0');
const HERO_FALLBACK='/production/svc-audiovisual.webp';
const ABOUT_FALLBACK='/production/about.webp';
const EVENT_FALLBACK='/production/event-coverage.webp';
/* Image from a slot: original for large visuals (hero, detail), light thumbnail for cards and gallery; else example. */
function pic(sl:Record<string,Slot>,id:string,fallback:string,large=false){
 const s=sl[id];
 return {src:(large?s?.path:s?.thumb||s?.path)||fallback,credit:s?.credit||'',own:!!s};
}
function useHeroParallax(root:React.RefObject<HTMLElement>){
 useEffect(()=>{const el=root.current;if(!el||reduced())return;
  const ctx=gsap.context(()=>{gsap.to('.side-hero-bg img',{yPercent:12,scale:1.06,ease:'none',scrollTrigger:{trigger:'.side-hero',start:'top top',end:'bottom top',scrub:true}})},el);
  requestAnimationFrame(()=>ScrollTrigger.refresh());return()=>ctx.revert()},[]);
}

/* ---------- A — HERO (same full-screen side hero as the old Production page: photo, right-aligned title, short text) ---------- */
function Hero({lang,ui,slots}:{lang:Lang;ui:UI;slots:Record<string,Slot>}){
 const h=pic(slots,'split.production',HERO_FALLBACK,true);
 return(<header className="side-hero sp-production pr-hero">
  <div className="side-hero-bg" aria-hidden="true"><Pic path={h.src} thumb={slots['split.production']?.thumb} srcset={slots['split.production']?.srcset} sizes="100vw" dataHero fetchpriority="high"/><i className="sp-veil"/></div>
  <div className="side-hero-in">
   <p className="label"><span>01</span> — ICT.RTV · {ui.heroKicker}</p>
   <h1>{ui.heroTitle}</h1>
   <p className="pr-hero-tag">{ui.heroTag}</p>
   <p className="lead">{ui.heroLead}</p>
   <div className="side-cta pr-hero-cta">
    <a href="#services" className="btn line">{ui.exploreServices}</a>
    <L to={path('quote',lang)} className="block btn">{ui.startProject} <span aria-hidden="true">→</span></L>
   </div>
   <p className="label pr-hero-cr">{h.credit?`${ui.crPhoto} ${h.credit}`:ui.heroSample}</p>
  </div>
 </header>);
}

/* ---------- B — ABOUT ---------- */
function About({lang,ui,slots}:{lang:Lang;ui:UI;slots:Record<string,Slot>}){
 const a=pic(slots,'production.about',ABOUT_FALLBACK);
 return(<section className="pr-sec pr-about" id="about" aria-labelledby="pr-about-h">
  <div className="pr-wrap pr-about-g">
   <div className="pr-about-copy" data-reveal>
    <p className="label"><span className="pr-num">01</span> — {ui.aboutLabel}</p>
    <h2 id="pr-about-h" className="pr-h2 pr-about-h">{ui.aboutTitleA}<br/>{ui.aboutPre?ui.aboutPre+' ':''}<span className="block">{ui.aboutBlock}</span> {ui.aboutPost}</h2>
    <p className="pr-about-lead">{ui.aboutDesc}</p>
    <p className="pr-about-brand">{ui.brandDesc}</p>
    <ul className="pr-tags">{ui.disciplines.map((d,i)=><li key={d}><span className="label">{pad(i+1)}</span>{d}</li>)}</ul>
   </div>
   <figure className="pr-about-ph" data-reveal>
    <img src={a.src} width={1200} height={900} alt={a.own?`${ui.aboutLabel} — ICT.RTV`:ui.aboutAlt} loading="lazy" decoding="async"/>
    {a.credit&&<figcaption className="label pr-ph-cr">{ui.crPhoto} {a.credit}</figcaption>}
   </figure>
  </div>
 </section>);
}

/* ---------- C — SERVICES ---------- */
function Services({lang,ui,slots,services,webContent}:{lang:Lang;ui:UI;slots:Record<string,Slot>;services:ProdService[];webContent:ProdContent['web']}){
 const base=path('production',lang);
 return(<section className="pr-sec pr-services" id="services" aria-labelledby="pr-services-h">
  <div className="pr-wrap">
   <header className="pr-head" data-reveal>
    <p className="label"><span className="pr-num">02</span> — {ui.servicesLabel}</p>
    <h2 id="pr-services-h" className="pr-h2">{ui.servicesTitleA} <span className="block">{ui.servicesTitleB}</span></h2>
    <p className="pr-sub">{ui.servicesLead}</p>
   </header>
   <div className="pr-svc-grid">
    {services.map((s,i)=>{const im=pic(slots,s.slot,s.fallback),web=s.id==='web-design-development',feat=i===0,to=`${base}/${s.id}`;
     return(<article key={s.id} className={'pr-svc'+(feat?' pr-svc-feat':'')+(web?' pr-svc-web':'')} data-reveal>
      <div className="pr-svc-ph">
       <img src={im.src} alt={im.own?`${pick(s.title,lang)} — ICT.RTV`:pick(s.alt,lang)} width={1000} height={750} loading="lazy" decoding="async"/>
       <span className="label pr-svc-n">{s.num}</span>
      </div>
      <div className="pr-svc-body">
       <h3 className="pr-svc-t"><L to={to}>{pick(s.title,lang)}</L></h3>
       <p className="pr-svc-d">{pick(s.desc,lang)}</p>
       <ul className="pr-svc-list">{s.items.map(it=><li key={it.en}>{pick(it,lang)}</li>)}</ul>
       {web&&<div className="pr-webbox">
        <p className="label">{ui.webFrom}</p>
        <p className="pr-price">{pick(webContent.price,lang)}</p>
        <p className="pr-webnote">{pick(webContent.note,lang)}</p>
       </div>}
       <div className="pr-svc-foot">
        {web
         ?<L to={to} className="btn line pr-webcta">{pick(webContent.cta,lang)} <span aria-hidden="true">→</span></L>
         :<L to={to} className="pr-more">{ui.serviceExplore} <span aria-hidden="true">→</span></L>}
        {feat&&<a className="pr-more pr-more-2" href="#event-coverage">{ui.eventJump} <span aria-hidden="true">↓</span></a>}
       </div>
      </div>
     </article>)})}
   </div>
  </div>
 </section>);
}

/* ---------- 3 — EVENT COVERAGE (under Audiovisual Production) ---------- */
function EventCoverage({lang,ui,slots,eventOptions,embedded=false}:{lang:Lang;ui:UI;slots:Record<string,Slot>;eventOptions:EventOpt[];embedded?:boolean}){
 const pr=usePrices();
 const price=(id:string,i:number)=>fcfaFull(pr[id]?.[i]??DEFAULTS[id][i],lang);
 const ev=pic(slots,'production.event',EVENT_FALLBACK);
 const coverage=eventOptions.slice(0,5);
 const title=<>{ui.eventTitleA} <span className="block">{ui.eventTitleB}</span></>;
 return(<section id={embedded?undefined:'event-coverage'} className={'pr-sec pr-event'+(embedded?' pr-embedded':'')} aria-labelledby="pr-event-h">
  <div className="pr-wrap">
   <header className="pr-head" data-reveal>
    <p className="label">{embedded?ui.eventLabel:<><span className="pr-num">03</span> — {ui.eventLabel}</>}</p>
    <h2 id="pr-event-h" className="pr-h2">{title}</h2>
    <p className="pr-sub">{ui.eventLead}</p>
   </header>
   <div className="pr-event-top">
    <figure className="pr-event-ph" data-reveal>
     <img src={ev.src} alt={ev.own?`${ui.eventLabel} — ICT.RTV`:ui.eventLead} width={1200} height={750} loading="lazy" decoding="async"/>
     {ev.credit&&<figcaption className="label pr-ph-cr">{ui.crPhoto} {ev.credit}</figcaption>}
    </figure>
    <div className="pr-event-intro" data-reveal>
     <p className="label">{ui.eventOptsLabel}</p>
     <p className="pr-event-lead">{ui.eventLead}</p>
     <p className="pr-event-cta"><L to={`${path('quote',lang)}?service=event-coverage`} className="btn line">{ui.eventOptionsCta} <span aria-hidden="true">→</span></L></p>
    </div>
   </div>
   <ol className="pr-event-opts">
    {eventOptions.map((o,i)=>(<li key={o.id} data-reveal>
     <span className="label pr-en">{pad(i+1)}</span>
     <h3>{pick(o.title,lang)}</h3>
     <p>{pick(o.desc,lang)}</p>
    </li>))}
   </ol>
   <details className="pr-pricing" data-reveal>
    <summary>
     <span className="pr-pricing-s">
      <span className="label">{ui.pricingSummaryLabel}</span>
      <span className="pr-pricing-t">{ui.pricingSummary}</span>
      <span className="pr-pricing-n">{ui.pricingNote}</span>
     </span>
     <span className="pr-pricing-ic" aria-hidden="true"/>
    </summary>
    <div className="pr-pricing-body">
     <p className="label pr-pricing-hint" aria-hidden="true">{ui.pricingScroll}</p>
     <div className="pr-table-wrap" role="region" aria-label={ui.pricingTableCaption} tabIndex={0}>
      <table className="pr-table">
       <caption className="sr">{ui.pricingTableCaption}</caption>
       <thead><tr><th scope="col"><span className="sr">{lang==='fr'?'Formule':'Option'}</span></th>{CATS.map(c=><th key={c.id} scope="col">{pick(P_EVENT_TYPES[c.id],lang)}</th>)}</tr></thead>
       <tbody>{coverage.map((o,ri)=>(<tr key={o.id}>
        <th scope="row">{pick(o.title,lang)}</th>
        {CATS.map(c=><td key={c.id}>{price(c.id,ri)}</td>)}
       </tr>))}</tbody>
      </table>
     </div>
     <div className="pr-albums">
      <h3>{ui.pricingAlbumsTitle}</h3>
      <ul>{ui.pricingAlbums.map(a=><li key={a}>{a}</li>)}</ul>
      <p className="pr-nego">{ui.pricingNegotiation}</p>
     </div>
     <p className="pr-disclaimer">{ui.eventDisclaimer}</p>
     <p className="pr-pricing-cta"><L to={`${path('quote',lang)}?service=event-coverage`} className="block btn">{ui.requestQuote} <span aria-hidden="true">→</span></L></p>
    </div>
   </details>
  </div>
 </section>);
}

/* ---------- 4 — OUR CREATIVE PACKAGES ---------- */
function Packages({lang,ui,packs,custom}:{lang:Lang;ui:UI;packs:Pack[];custom:ProdContent['custom']}){
 return(<section className="pr-sec pr-packs" id="packages" aria-labelledby="pr-packs-h">
  <div className="pr-wrap">
   <header className="pr-head pr-head-c" data-reveal>
    <p className="label"><span className="pr-num">04</span> — {ui.packagesLabel}</p>
    <h2 id="pr-packs-h" className="pr-h2 pr-h2-wide">{ui.packagesTitle}</h2>
    <p className="pr-sub pr-sub-lg">{ui.packagesSub}</p>
   </header>
   <div className="pr-pack-grid">
    {packs.map(p=>(<article key={p.id} className="pr-pack" data-reveal>
     <p className="label pr-pack-n">{ui.packN} {p.num}</p>
     <h3 className="pr-pack-t">{pick(p.title,lang)}</h3>
     <p className="pr-pack-tg"><span className="label">{ui.packTarget}</span> {pick(p.target,lang)}</p>
     <p className="label pr-pack-inc">{ui.packIncludes}</p>
     <ul className="pr-pack-list">{p.includes.map(it=><li key={it.en}>{pick(it,lang)}</li>)}</ul>
     <L to={`${path('quote',lang)}?pack=${p.id}`} className="btn line pr-pack-cta">{ui.packCta} <span aria-hidden="true">→</span></L>
    </article>))}
   </div>
   <div className="pr-custom" data-reveal>
    <div className="pr-custom-t">
     <p className="label">{pick(custom.eyebrow,lang)}</p>
     <h3>{pick(custom.title,lang)}</h3>
     <p>{pick(custom.desc,lang)}</p>
    </div>
    <L to={`${path('quote',lang)}?service=${custom.id}`} className="block btn">{pick(custom.cta,lang)} <span aria-hidden="true">→</span></L>
   </div>
  </div>
 </section>);
}

/* ---------- 5 — COMMUNITY MANAGEMENT (within Digital Communication) ---------- */
function Community({lang,ui,cmOne,cmLevels,embedded=false}:{lang:Lang;ui:UI;cmOne:ProdContent['cmOne'];cmLevels:ProdContent['cmLevels'];embedded?:boolean}){
 return(<section id={embedded?undefined:'community-management'} className={'pr-sec pr-cm'+(embedded?' pr-embedded':'')} aria-labelledby="pr-cm-h">
  <div className="pr-wrap">
   <header className="pr-head" data-reveal>
    <p className="label">{embedded?ui.cmLabel:<><span className="pr-num">05</span> — {ui.cmLabel}</>}</p>
    <h2 id="pr-cm-h" className="pr-h2">{ui.cmTitleA} <span className="block">{ui.cmTitleB}</span></h2>
    <p className="pr-sub">{ui.cmLead}</p>
   </header>
   <div className="pr-cm-grid">
    <div className="pr-cm-one" data-reveal>
     <h3 className="pr-h3">{ui.cmOneTitle}</h3>
     <ol className="pr-cm-list">{cmOne.map((it,i)=>(<li key={it.en||i}><span className="label">{pad(i+1)}</span><span>{pick(it,lang)}</span></li>))}</ol>
    </div>
    <div className="pr-cm-month" data-reveal>
     <h3 className="pr-h3">{ui.cmMonthTitle}</h3>
     <ul className="pr-levels">{cmLevels.map((lv,i)=>(<li key={lv.id}><span className="label">{ui.cmLevelLabel} {pad(i+1)}</span><strong>{pick(lv.name,lang)}</strong></li>))}</ul>
     <p className="pr-cm-note">{ui.cmMonthNote}</p>
     <L to={`${path('quote',lang)}?service=community-management`} className="block btn">{ui.cmCta} <span aria-hidden="true">→</span></L>
    </div>
   </div>
  </div>
 </section>);
}

/* ---------- 6 — PORTFOLIO / OUR WORK ---------- */
function Work({lang,ui,slots,workCats}:{lang:Lang;ui:UI;slots:Record<string,Slot>;workCats:ProdContent['workCats']}){
 const [cat,setCat]=useState('all');
 const list=useMemo(()=>cat==='all'?P_WORK:P_WORK.filter(w=>w.cat===cat),[cat]);
 const catName=(id:string)=>pick(workCats.find(c=>c.id===id)!.name,lang);
 return(<section className="pr-sec pr-work" id="work" aria-labelledby="pr-work-h">
  <div className="pr-wrap">
   <header className="pr-head" data-reveal>
    <p className="label"><span className="pr-num">06</span> — {ui.workLabel}</p>
    <h2 id="pr-work-h" className="pr-h2">{ui.workTitleA} <span className="block">{ui.workTitleB}</span></h2>
    <p className="pr-sub">{ui.workLead}</p>
   </header>
   <div className="pr-work-bar" data-reveal>
    <div className="pr-filters" role="group" aria-label={ui.workFiltersLabel}>
     <button type="button" aria-pressed={cat==='all'} onClick={()=>setCat('all')}>{ui.workAll}</button>
     {workCats.map(c=><button key={c.id} type="button" aria-pressed={cat===c.id} onClick={()=>setCat(c.id)}>{pick(c.name,lang)}</button>)}
    </div>
    <p className="label pr-count" aria-live="polite">{list.length} {list.length===1?ui.workCountOne:ui.workCountMany}</p>
   </div>
   <ul className="pr-work-grid" key={cat}>
    {list.map(w=>{const im=pic(slots,w.slot,w.fallback),cn=catName(w.cat);
     return(<li key={w.n} className="pr-work-it">
      <figure className="pr-work-f">
       <div className="pr-work-ph">
        <img src={im.src} alt={im.own?`${cn} — ICT.RTV`:pick(w.alt,lang)} width={800} height={600} loading="lazy" decoding="async"/>
        {!im.own&&<span className="label pr-work-b">{ui.workSample}</span>}
       </div>
       <figcaption><span className="label pr-work-cat">{cn}</span>{im.credit&&<span className="label pr-work-cr">{ui.crPhoto} {im.credit}</span>}</figcaption>
      </figure>
     </li>)})}
   </ul>
   <p className="pr-work-note">{ui.workNote}</p>
  </div>
 </section>);
}

/* ---------- 7 — WHY CHOOSE ICT.RTV? ---------- */
function Why({lang,ui,why}:{lang:Lang;ui:UI;why:ProdContent['why']}){
 return(<section className="pr-sec pr-why" aria-labelledby="pr-why-h">
  <div className="pr-wrap pr-why-g">
   <div className="pr-why-head" data-reveal>
    <p className="label"><span className="pr-num">07</span> — {ui.whyLabel}</p>
    <h2 id="pr-why-h" className="pr-h2">{ui.whyTitle1}<br/><span dangerouslySetInnerHTML={{__html:ui.whyTitle2}}/></h2>
   </div>
   <ul className="pr-why-list">
    {why.map((w,i)=>(<li key={w.title.en||i} data-reveal>
     <span className="label pr-why-n">{pad(i+1)}</span>
     <h3>{pick(w.title,lang)}</h3>
     <p>{pick(w.text,lang)}</p>
    </li>))}
   </ul>
  </div>
 </section>);
}

/* ---------- 8 — FINAL CALL TO ACTION ---------- */
function FinalCta({lang,ui}:{lang:Lang;ui:UI}){
 return(<section className="pr-sec pr-cta" aria-labelledby="pr-cta-h">
  <div className="pr-wrap">
   <div className="pr-cta-in" data-reveal>
    <p className="label"><span className="pr-num">08</span> — {ui.ctaLabel}</p>
    <h2 id="pr-cta-h" className="pr-cta-h">{ui.ctaTitle1}<br/>{ui.ctaTitle2}</h2>
    <p className="pr-cta-d">{ui.ctaDesc}</p>
    <div className="pr-cta-btns">
     <L to={path('quote',lang)} className="block btn">{ui.startProject} <span aria-hidden="true">→</span></L>
     <L to={path('contact',lang)} className="btn line">{ui.contactUs}</L>
    </div>
   </div>
   <p className="pr-credit label">{ui.sampleCredit}</p>
  </div>
 </section>);
}

/* ---------- MAIN PRODUCTION PAGE ---------- */
export function ProductionPage({lang}:{lang:Lang}){
 const c=useProdContent(lang),ui=c.ui,slots=useSlots(),root=useRef<HTMLElement>(null);
 useHeroParallax(root);useReveal();
 return(<main id="main" ref={root} className="pr-page side-production">
  <Hero lang={lang} ui={ui} slots={slots}/>
  <About lang={lang} ui={ui} slots={slots}/>
  <Services lang={lang} ui={ui} slots={slots} services={c.services} webContent={c.web}/>
  <EventCoverage lang={lang} ui={ui} slots={slots} eventOptions={c.eventOptions}/>
  <Packages lang={lang} ui={ui} packs={c.packs} custom={c.custom}/>
  <Community lang={lang} ui={ui} cmOne={c.cmOne} cmLevels={c.cmLevels}/>
  <Work lang={lang} ui={ui} slots={slots} workCats={c.workCats}/>
  <Why lang={lang} ui={ui} why={c.why}/>
  <FinalCta lang={lang} ui={ui}/>
  <Other side="media" lang={lang} slots={slots}/>
 </main>);
}

/* ---------- DEDICATED SERVICE DETAIL PAGE (/production/:slug) ---------- */
export function ServiceDetail({lang}:{lang:Lang}){
 const {slug=''}=useParams(),c=useProdContent(lang),ui=c.ui,slots=useSlots(),s=c.services.find(v=>v.id===slug);
 useEffect(()=>{document.title=s?`${pick(s.title,lang)} · ICT.RTV`:`${ui.back} · ICT.RTV`},[lang,s]);
 useReveal(s?.id);
 if(!s)return(<main id="main" className="page pr-detail"><p className="label">{ui.detailLabel}</p><h1>{ui.notFound}</h1>
  <p><L to={path('production',lang)} className="block btn">← {ui.back}</L></p></main>);
 const idx=c.services.findIndex(v=>v.id===s.id),next=c.services[(idx+1)%c.services.length],im=pic(slots,s.slot,s.fallback,true),web=s.id==='web-design-development',base=path('production',lang);
 return(<main id="main" className="pr-page pr-detail">
  <header className="pr-dhero">
   <div className="pr-wrap pr-dhero-g">
    <div className="pr-dhero-t">
     <Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].production,to:base},{name:pick(s.title,lang)}]}/>
     <p className="label pr-dhero-k"><L to={base} className="pr-back">← {ui.back}</L><span>— {s.num} / {pad(c.services.length)}</span></p>
     <h1>{pick(s.title,lang)}</h1>
     <p className="lead">{pick(s.desc,lang)}</p>
     <div className="pr-dhero-cta">
      <L to={`${path('quote',lang)}?service=${s.id}`} className="block btn">{ui.startProject} <span aria-hidden="true">→</span></L>
      <L to={base} className="btn line">{ui.allServices}</L>
     </div>
    </div>
    <figure className="pr-dhero-ph" data-reveal>
     <img src={im.src} alt={im.own?`${pick(s.title,lang)} — ICT.RTV`:pick(s.alt,lang)} width={1000} height={750} decoding="async"/>
     {im.credit&&<figcaption className="label pr-ph-cr">{ui.crPhoto} {im.credit}</figcaption>}
    </figure>
   </div>
  </header>
  <section className="pr-sec pr-dbody" aria-label={ui.included}>
   <div className="pr-wrap pr-dbody-g">
    <div className="pr-dlist-w" data-reveal>
     <p className="label">{ui.included}</p>
     <ul className="pr-dlist">{s.items.map((it,i)=>(<li key={it.en}><span className="label">{pad(i+1)}</span><span>{pick(it,lang)}</span></li>))}</ul>
    </div>
    <aside className="pr-daside" data-reveal>
     {web&&<div className="pr-dprice">
      <p className="label">{ui.webFrom}</p>
      <p className="pr-price">{pick(c.web.price,lang)}</p>
      <p className="pr-webnote">{pick(c.web.note,lang)}</p>
      <p className="pr-dprice-web"><L to={`${path('quote',lang)}?service=${s.id}`} className="btn line">{pick(c.web.cta,lang)} <span aria-hidden="true">→</span></L></p>
     </div>}
     <div className="pr-cta-card">
      <p className="label">{ui.startProject}</p>
      <h2>{ui.detailCtaTitle}</h2>
      <p>{ui.detailCtaText}</p>
      <div className="pr-cta-card-b">
       <L to={`${path('quote',lang)}?service=${s.id}`} className="block btn">{ui.requestQuote} <span aria-hidden="true">→</span></L>
       <L to={path('contact',lang)} className="btn line">{ui.contactUs}</L>
      </div>
     </div>
    </aside>
   </div>
  </section>
  {s.id==='audiovisual-production'&&<EventCoverage lang={lang} ui={ui} slots={slots} eventOptions={c.eventOptions} embedded/>}
  {s.id==='digital-communication'&&<Community lang={lang} ui={ui} cmOne={c.cmOne} cmLevels={c.cmLevels} embedded/>}
  <nav className="pr-dnext" aria-label={ui.nextService}>
   <div className="pr-wrap">
    <L to={`${base}/${next.id}`} className="pr-dnext-a">
     <span className="label">{ui.nextService} · {next.num}</span>
     <span className="pr-dnext-t">{pick(next.title,lang)} <span className="pr-dnext-g" aria-hidden="true">→</span></span>
    </L>
    <p className="pr-dnext-all"><L to={base} className="pr-more">← {ui.allServices}</L></p>
   </div>
  </nav>
 </main>);
}
