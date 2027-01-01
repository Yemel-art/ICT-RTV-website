/* Menu (Dec 2026; 26 Dec: classic fixed header on every public page): logo top left; top right a row of
   useful actions — violet "Actualités" button (the quote stays in the menu footer), then a chalk pill with Contact, language and Menu.
   Menu opens a full-screen index: the panel unfolds from the bottom, big numbered titles rise out of their
   baselines one after another, and on desktop a 4:5 frame previews the page under the pointer (photos from
   admin > Photos du site > Menu). Choosing a page hands over to the violet curtain (src/transition.ts),
   which covers the menu as it closes. Reduced motion: the index simply appears and disappears. */
import {useEffect,useRef,useState} from 'react';import {useLocation,useNavigate} from 'react-router-dom';import gsap from 'gsap';
import {PAGES,path,resolve,Lang,PageKey} from '../i18n/routes';import {NAV,UI} from '../i18n/messages';import {go} from '../transition';import {lockScroll} from '../scroll';import {initSlots,type Slot} from '../slots';
export {go} from '../transition';
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const pad=(n:number)=>String(n).padStart(2,'0');
/* 25 Dec: the menu mirrors the "two sites in one" logic — Production (client side) and Media (the web media side)
   as two groups, then ICT.RTV itself. Group headers open the two side homepages (/production, /media).
   The quote request stays the violet button at the bottom. */
const GROUPS:{link?:PageKey;title:Record<Lang,string>;desc:Record<Lang,string>;items:PageKey[]}[]=[
 {link:'production',title:{en:'Creatives',fr:'Créatifs'},desc:{en:'A creative production & communication studio: audiovisual, digital, design and web.',fr:'Un studio de production créative & de communication : audiovisuel, digital, design et web.'},items:['services']},
 {link:'media',title:{en:'Media',fr:'Média'},desc:{en:'Everything our web media makes: programmes, shows, podcasts, campus news, events, music.',fr:'Tout ce que fabrique notre web média : programmes, émissions, podcasts, actualité, événements, musique.'},items:['radio','tv','news','events','podcasts','music']},
 {title:{en:'ICT.RTV',fr:'ICT.RTV'},desc:{en:'Who we are and how to reach us.',fr:'Qui nous sommes et comment nous joindre.'},items:['home','about','team','contact']}];
const FLAT=GROUPS.flatMap(g=>g.items);
const PREVS=GROUPS.flatMap(g=>[...(g.link?[g.link]:[]),...g.items]);/* previews: each group's own page, then its items */
const NUMS=new Map(FLAT.map((k,i)=>[k,i+1]));
const TOTAL=FLAT.length+1;/* + the quote button */
/* DRAFT one-liners shown under the preview, to be reviewed by the owner */
const BLURB:Record<Lang,Partial<Record<PageKey,string>>>={
en:{home:'ICT.RTV at a glance: partners, who we are, our social media.',about:'Who we are, what we stand for.',radio:'Our programmes and their presenters.',tv:'Our shows, from Le Journal to YAHBAD.',news:'What is happening on campus.',events:'Dates to keep, events to film.',podcasts:'Conversations to watch or listen to.',music:'Our music page, coming soon.',team:'The people behind ICT.RTV.',services:'Two sides: Creatives and Media.',contact:'Write to us, call us, find us.',media:'The web media side, in one page.',production:'A creative production and communication studio: services, packages, portfolio and quotes.',quote:'Tell us about your event.'},
fr:{home:'ICT.RTV en un regard : partenaires, qui nous sommes, nos réseaux.',about:'Qui nous sommes, ce que nous défendons.',radio:'Nos programmes et leurs présentateurs.',tv:'Nos émissions, du Journal à YAHBAD.',news:'Ce qui se passe sur le campus.',events:'Les dates à retenir, les événements à filmer.',podcasts:'Des conversations à voir ou écouter.',music:'Notre page musique, bientôt.',team:'Les personnes derrière ICT.RTV.',services:'Deux faces : Créatifs et Média.',contact:'Écrivez-nous, appelez-nous, venez nous voir.',media:'La face web média, en une page.',production:'Un studio de production créative et de communication : services, packs, réalisations et devis.',quote:'Parlez-nous de votre événement.'}};
const T={en:{menu:'Menu',close:'Close',index:'Index',pages:'pages',quote:'Request a quote',news:'News',newsShort:'News',contact:'Contact',esc:'Esc to close',soon:'Photo to come'},
fr:{menu:'Menu',close:'Fermer',index:'Sommaire',pages:'pages',quote:'Demander un devis',news:'Actualités',newsShort:'Actus',contact:'Contact',esc:'Échap pour fermer',soon:'Photo à venir'}};
/* Preview photo: its own slot menu.<page> first, then a photo the site already has for that page. */
const FALLBACK:Partial<Record<PageKey,string>>={about:'about.main',tv:'home.shows.1',services:'services.weddings.photo',home:'home.moments.1',media:'split.media',production:'split.production'};
let slotCache:Promise<Record<string,Slot>>|null=null;
const loadSlots=()=>slotCache??=(initSlots()?Promise.resolve(initSlots()!):fetch('/api/slots').then(r=>r.ok?r.json():{}).catch(()=>({})));

export default function Nav({lang}:{lang:Lang}){
const loc=useLocation(),nav=useNavigate(),cur=resolve(loc.pathname),other:Lang=lang==='en'?'fr':'en',t=T[lang];
const [open,setOpen]=useState(false),[shown,setShown]=useState(false),[hov,setHov]=useState<PageKey|null>(null),[slots,setSlots]=useState<Record<string,Slot>>({});
const btn=useRef<HTMLButtonElement>(null),refocus=useRef(false),panel=useRef<HTMLDivElement>(null),tl=useRef<gsap.core.Timeline|null>(null),leaving=useRef(false);
const here=cur?.key??'home',langTo=path(here,other)+(cur?.rest?'/'+cur.rest:'');
const img=(k:PageKey)=>slots['menu.'+k]??(FALLBACK[k]?slots[FALLBACK[k]!]:undefined);
/* route changed (usually under the curtain): drop the menu at once, no exit animation */
useEffect(()=>{if(!open)return;leaving.current=true;tl.current?.kill();setOpen(false);setShown(false)},[loc.pathname]);// eslint-disable-line

/* open: mount, then animate in */
useEffect(()=>{const p=panel.current;if(!open||!p)return;loadSlots().then(setSlots);
const q=gsap.utils.selector(p);tl.current?.kill();
if(reduced()){gsap.set(p,{clearProps:'all'});return}
tl.current=gsap.timeline()
 .fromTo(p,{clipPath:'inset(100% 0% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.32,ease:'expo.out'})
 .fromTo(q('.menu-t > span'),{yPercent:110},{yPercent:0,duration:.42,ease:'expo.out',stagger:.025},'-=.18')
 .fromTo(q('.menu-n, .menu-top > *, .menu-foot > *'),{opacity:0,y:10},{opacity:1,y:0,duration:.28,ease:'expo.out',stagger:.015},'<.05')
 .fromTo(q('.menu-prev'),{clipPath:'inset(0% 0% 100% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.34,ease:'expo.out'},'<.08')},[open]);

/* once the pill is back, give focus back to it */
useEffect(()=>{if(!shown&&refocus.current){refocus.current=false;btn.current?.focus({preventScroll:true})}},[shown]);
/* keys, focus trap, scroll lock while open */
useEffect(()=>{if(!open)return;const p=panel.current!;
const first=p.querySelector<HTMLElement>('[aria-current=page]')??p.querySelector<HTMLElement>('.menu-list a');first?.focus({preventScroll:true});
const k=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();close()}
 if(e.key==='Tab'){const f=[...p.querySelectorAll<HTMLElement>('a,button')].filter(x=>x.offsetParent);if(!f.length)return;
  const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}};
addEventListener('keydown',k);document.documentElement.classList.add('menu-open');lockScroll(true);
return()=>{removeEventListener('keydown',k);document.documentElement.classList.remove('menu-open');lockScroll(false)}},[open]);// eslint-disable-line

function show(){leaving.current=false;setHov(null);setShown(true);setOpen(true)}
/* close: titles leave upward, the panel folds back down into the pill; exit = 70% of entry */
function close(focusBtn=true){const p=panel.current;if(!p||leaving.current)return;leaving.current=true;
const done=()=>{setOpen(false);setShown(false);leaving.current=false;refocus.current=focusBtn};
tl.current?.kill();if(reduced())return done();const q=gsap.utils.selector(p);
tl.current=gsap.timeline({onComplete:done})
 .to(q('.menu-t > span'),{yPercent:-110,duration:.2,ease:'power2.out',stagger:.012})
 .to(q('.menu-n, .menu-top > *, .menu-foot > *, .menu-prev'),{opacity:0,duration:.14,ease:'power2.out'},'<')
 .to(p,{clipPath:'inset(100% 0% 0% 0%)',duration:.26,ease:'power3.inOut'},'-=.12')}

const pick=(to:string)=>(e:React.MouseEvent)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();
if(to===location.pathname){close();go(nav,to);return}/* same page: fold away and glide to the top */
go(nav,to)};/* the curtain unrolls over the open menu; the route change then removes it */
const switchLang=(e:React.MouseEvent)=>{e.preventDefault();localStorage.setItem('lang',other);go(nav,langTo)};
const focusKey=hov??(PREVS.includes(here)?here:'home');

return(<>
<header className="hud"><a className="skip" href="#main">{UI[lang].skip}</a>
<a className="hud-logo" href={path('home',lang)} onClick={pick(path('home',lang))} aria-label="ICT.RTV"><img src="/brand/logo-block.png" alt="ICT.RTV" width="64"/></a>
<div className="hud-actions" hidden={shown}>
 <a className="hud-cta" href={path('news',lang)} onClick={pick(path('news',lang))} aria-current={here==='news'?'page':undefined}><span className="hud-cta-l">{t.news}</span><span className="hud-cta-s">{t.newsShort}</span></a>
 <div className="hud-pill">
  <a className="hud-contact label" href={path('contact',lang)} onClick={pick(path('contact',lang))} aria-current={here==='contact'?'page':undefined}>{t.contact}</a>
  <a className="hud-lang label" href={langTo} lang={other} hrefLang={other} onClick={switchLang} aria-label={UI[lang].lang}>{other.toUpperCase()}</a>
  <button ref={btn} className="hud-menu" aria-expanded={open} aria-controls="menu" onClick={show}>
   <i className="dot" aria-hidden="true"/><span className="label">{t.menu}</span></button>
 </div>
</div></header>
{shown&&<div id="menu" ref={panel} className="menu" role="dialog" aria-modal="true" aria-label={t.menu} data-lenis-prevent onMouseLeave={()=>setHov(null)}>
 <div className="menu-top"><p className="label">{t.index} · {pad(TOTAL)} {t.pages}</p>
  <button className="menu-x label" onClick={()=>close()}>{t.close}<span aria-hidden="true"> ✕</span></button></div>
 <nav aria-label="Main" className="menu-nav"><div className={'menu-groups'+(hov?' is-hov':'')}>
  {GROUPS.map(g=>(<section className="menu-g" key={g.link||'ictrtv'}>
   {g.link
    ?<a className="menu-g-h" href={path(g.link,lang)} onClick={pick(path(g.link,lang))} aria-current={here===g.link?'page':undefined} onMouseEnter={()=>setHov(g.link!)} onFocus={()=>setHov(g.link!)}>
      <span className="label">{g.title[lang]}</span><span className="menu-g-d">{g.desc[lang]}</span></a>
    :<p className="menu-g-h"><span className="label">{g.title[lang]}</span><span className="menu-g-d">{g.desc[lang]}</span></p>}
   <ol className="menu-list">{g.items.map(k=>{const to=path(k,lang);return(<li key={k} className={hov===k?'on':''}>
    <a href={to} onClick={pick(to)} aria-current={here===k?'page':undefined} onMouseEnter={()=>setHov(k)} onFocus={()=>setHov(k)}>
     <span className="label menu-n">{pad(NUMS.get(k)!)}</span><span className="menu-t"><span>{k==='home'?'ICT.RTV':NAV[lang][k]}</span></span></a></li>)})}</ol>
  </section>))}</div></nav>
 <figure className="menu-prev" aria-hidden="true">
  {PREVS.map(k=>{const s=img(k);return(<div key={k} className={'menu-img'+(k===focusKey?' on':'')+(s?'':' empty')}>
   {s?<img src={s.thumb||s.path} alt="" loading="lazy"/>:<><strong>{pad(PREVS.indexOf(k)+1)}</strong><span className="label">{t.soon}</span></>}</div>)})}
  <figcaption><span className="label">{pad(PREVS.indexOf(focusKey)+1)} — {focusKey==='home'?'ICT.RTV':NAV[lang][focusKey]}</span><span>{BLURB[lang][focusKey]}</span></figcaption></figure>
 <div className="menu-foot">
  <a className="block btn" href={path('quote',lang)} onClick={pick(path('quote',lang))} aria-current={here==='quote'?'page':undefined}>{t.quote}</a>
  <p className="menu-lang label">{(['en','fr'] as Lang[]).map(l=>l===lang?<span key={l} aria-current="true">{l.toUpperCase()}</span>
   :<a key={l} href={langTo} lang={l} hrefLang={l} onClick={switchLang}>{l.toUpperCase()}</a>)}</p>
  <p className="label menu-esc">{t.esc}</p>
  <a className="menu-admin" href="/admin" title="Administration" rel="nofollow">Admin</a></div>
</div>}
</>)}
