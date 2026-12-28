/* Home (25 Dec v2): short and calm, no endless loop.
   01 Slogan over the Production / Media split (Media 85% on the left, Production 15% on the right; 90 / 10 on phones).
   02 ICT.RTV at a glance: the brands we work with (horizontal marquee), who we are, our social media and key facts.
   03 Footer: contact, every page, back to the top.
   The media chapters (programmes, shows, now, podcasts, moments, team) moved to the Media page (src/Chapters.tsx).
   Smooth inertia comes from Lenis (src/scroll.ts). prefers-reduced-motion: no slideshow, no leaning. */
import {useEffect,useState} from 'react';import {bootHere,type BootPartner} from './boot';
import type {Lang,PageKey} from './i18n/routes';import {path,PAGES} from './i18n/routes';import {NAV,SLOGAN} from './i18n/messages';import L from './components/L';
import type {Slot} from './slots';import {useSlots} from './slots';import Split,{touchy,type HeroVids} from './Split';import {ContactInfo,SOCIALS} from './Info';import {scrollToY} from './scroll';import {ytId} from './yt';

/* Copy. French = DRAFT translations, to review. */
const C={en:{
 pause:'Pause video',play:'Play video',hover:'Hover a side',tap:'Tap a side',
 partnersK:'Partners & collaborations',
 aboutK:'Who we are',lead:'ICT.RTV tells the news that matters to young Cameroonians: checked, sourced and told in their own words, in French and English. 100% digital, with no broadcast channel: our content lives on the web and on social media.',
 vals:['Direct','Sourced','Relatable'],aboutAll:'About ICT.RTV',teamAll:'Meet the team',
 socialK:'Our social media',infoK:'About us',info:[['Status','Student web media of ICT University'],['Formats','Articles, programmes, shows, podcasts, events'],['Languages','French & English'],['Based in','Yaoundé, Cameroon']],
 contact:'Contact us',endK:'Contact',endH:['Let’s make it','known'],pages:'Every page',top:'Back to the top'},
fr:{
 pause:'Mettre la vidéo en pause',play:'Lire la vidéo',hover:'Survolez une face',tap:'Touchez une face',
 partnersK:'Partenaires & collaborations',
 aboutK:'Qui sommes-nous',lead:'ICT.RTV raconte l’actualité qui compte pour les jeunes Camerounais : vérifiée, sourcée et racontée avec leurs mots, en français et en anglais. 100 % numérique, sans antenne : nos contenus vivent sur le web et les réseaux sociaux.',
 vals:['Direct','Sourcé','Proche'],aboutAll:'À propos d’ICT.RTV',teamAll:'Voir l’équipe',
 socialK:'Nos réseaux sociaux',infoK:'Infos sur nous',info:[['Statut','Web média étudiant d’ICT University'],['Formats','Articles, programmes, émissions, podcasts, événements'],['Langues','Français et anglais'],['Basé à','Yaoundé, Cameroun']],
 contact:'Nous contacter',endK:'Contact',endH:['Faisons-le','savoir'],pages:'Toutes les pages',top:'Retour en haut'}};
const reduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Optional YouTube video per side of the home screen (admin > Photos et vidéos du site, card Production / Média). */
const NOVIDS:HeroVids={media:null,production:null};
function useHeroVids(){const [v,setV]=useState<HeroVids>(()=>{const h=bootHere()?.hero;return h?{media:h.media||null,production:h.production||null}:NOVIDS});
useEffect(()=>{if(bootHere()?.hero)return;fetch('/api/hero').then(r=>r.json()).then((j:HeroVids)=>setV({media:j?.media||null,production:j?.production||null})).catch(()=>{})},[]);return v}

/* 01 First screen: the Production / Media split under the slogan. One photo per side (admin > Photos du site);
   when a YouTube link is set for a side, the video plays there automatically instead (muted, looped). */
function Hero({lang,slots,vids}:{lang:Lang;slots:Record<string,Slot>;vids:HeroVids}){const c=C[lang],[paused,setPaused]=useState(false);
/* Touch wording is chosen after hydration so the server HTML and the first client render match. */
const [tap,setTap]=useState(false);useEffect(()=>{if(touchy())setTap(true)},[]);
/* Pause/play only appears once JS runs (and never under reduced motion), so the server HTML has no button. */
const [motion,setMotion]=useState(false);useEffect(()=>{if(!reduced())setMotion(true)},[]);
const hasVid=!!(ytId(vids.media||'')||ytId(vids.production||''));
/* identity strip: slogan + cue (+ pause/play when a video plays) in one slim bar above the halves */
const head=(<div className="sp-top">
 <h1 className="sp-top-k"><i className="dot" aria-hidden="true"/><strong>{SLOGAN[lang]}</strong><span className="sp-top-sub">{lang==='fr'?SLOGAN.en:SLOGAN.fr}</span></h1>
 <p className="label sp-top-cue" aria-hidden="true">{tap?c.tap:c.hover}</p>
 {hasVid&&motion&&<button type="button" className="hero-pp label" aria-pressed={paused} aria-label={paused?c.play:c.pause} onClick={()=>setPaused(p=>!p)}><i aria-hidden="true" className={paused?'is-play':'is-pause'}/><span className="hero-pp-t">{paused?c.play:c.pause}</span></button>}
 </div>);
return(<section className="ch ch-hero is-split">
<Split lang={lang} slots={slots} cls="split-hero" vids={vids} paused={paused} head={head}/></section>)}

/* Social accounts: link from the admin Settings when filled, else the official account URL. */
function Socials(){const [s,setS]=useState<Record<string,string>>(()=>bootHere()?.settings||{});
useEffect(()=>{if(bootHere()?.settings)return;fetch('/api/settings').then(r=>r.json()).then(setS).catch(()=>setS({}))},[]);
return(<ul className="ha-soc">{SOCIALS.map(a=>(<li key={a.key}><a href={s[a.key]||a.url} target="_blank" rel="noopener noreferrer">
 <span className="ha-soc-n">{a.name}</span><span className="ha-soc-h label">{a.handle}</span><span className="ha-soc-a" aria-hidden="true">↗</span></a></li>))}</ul>)}

/* Partners (admin > Partenaires): name + optional logo, in the admin's order. No list saved yet = the 8 default names. */
type Partner=BootPartner;
function usePartners(){const [p,setP]=useState<Partner[]|null>(()=>{const b=bootHere();return b?.partners?b.partners:null});
useEffect(()=>{if(bootHere()?.partners)return;fetch('/api/partners').then(r=>r.json()).then((a:Partner[])=>setP(Array.isArray(a)?a:[])).catch(()=>setP([]))},[]);return p}

/* 02 ICT.RTV at a glance: partner logos in a horizontal marquee (uploaded logo, else the name as a wordmark),
   a short presentation, the social accounts and key facts. */
function AboutICT({lang,partners}:{lang:Lang;partners:Partner[]|null}){const c=C[lang];
return(<section className="ch ha" aria-labelledby="h-about">
<h2 id="h-about" className="sr">{lang==='fr'?'ICT.RTV en bref':'ICT.RTV at a glance'}</h2>
{partners&&partners.length>0&&<div className="ha-partners"><p className="label">{c.partnersK}</p>
 <div className="mq ha-mq" role="group" aria-label={c.partnersK}><div className="mq-t">
 {[0,1].map(g=><div key={g} className="mq-g" aria-hidden={g?true:undefined}>{partners.map((p,i)=>
  <span key={i} className="hp-item">{p.path?<img src={p.thumb||p.path} alt={g?'':p.name} loading="lazy"/>:<span className="hp-w">{p.name}</span>}</span>)}</div>)}
 </div></div></div>}
<div className="ha-grid">
 <div className="ha-copy"><p className="label">{c.aboutK}</p>
  <h3>{lang==='fr'?<>Le <span className="block">web média</span> d’ICT University</>:<>The <span className="block">web media</span> of ICT University</>}</h3>
  <p className="lead">{c.lead}</p>
  <ul className="ha-vals label">{c.vals.map(v=><li key={v}><i className="dot" aria-hidden="true"/>{v}</li>)}</ul>
  <p className="ha-cta"><L to={path('about',lang)} className="block btn">{c.aboutAll}</L><L to={path('team',lang)} className="btn line">{c.teamAll}</L></p></div>
 <div className="ha-side">
  <section className="ha-card"><p className="label">{c.socialK}</p><Socials/></section>
  <section className="ha-card"><p className="label">{c.infoK}</p>
   <dl className="ha-info">{c.info.map(([k,v])=><div key={k}><dt className="label">{k}</dt><dd>{v}</dd></div>)}</dl>
   <L to={path('contact',lang)} className="btn line">{c.contact}</L></section></div></div></section>)}

/* 03 Footer: contact, every page, logo and back to the top. No "keep scrolling" loop any more. */
function End({lang}:{lang:Lang}){const c=C[lang],flags=bootHere()?.flags?.policy,pages=PAGES.filter(k=>k!=='home'&&(k!=='policy'||!!flags?.[lang])) as PageKey[];
return(<footer className="ch ch-end" aria-labelledby="h-end"><p className="label">{c.endK}</p><h2 id="h-end">{c.endH[0]} <span className="block">{c.endH[1]}</span></h2>
<div className="end-grid"><div><ContactInfo lang={lang}/><L to={path('contact',lang)} className="block btn">{NAV[lang].contact}</L></div>
<nav aria-label={c.pages}><p className="label">{c.pages}</p><ul className="end-pages">{pages.map(k=><li key={k}><L to={path(k,lang)}>{NAV[lang][k]}</L></li>)}</ul></nav></div>
<div className="end-f"><img src="/brand/logo-block.png" alt="ICT.RTV" width="64" height="64"/><p className="label">© {bootHere()?.year??new Date().getFullYear()} ICT.RTV · ICT University</p>
<button className="btn line end-top" onClick={()=>scrollToY(0,false)}>{c.top} ↑</button></div></footer>)}

export default function Home({lang}:{lang:Lang}){const slots=useSlots(),partners=usePartners(),vids=useHeroVids();
return(<main id="main" className="home"><Hero lang={lang} slots={slots} vids={vids}/><AboutICT lang={lang} partners={partners}/><End lang={lang}/></main>)}
