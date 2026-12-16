/* Menu (Dec 2026): no top bar. The page stays clean; a small floating "Menu" pill sits bottom centre
   (thumb reach on phones, away from the chapter marker bottom left). It opens a full-screen index:
   the panel rises from the pill, big numbered titles rise out of their baselines one after another,
   and on desktop a 4:5 frame previews the page under the pointer (photos from admin > Photos du site > Menu).
   Choosing a page hands over to the violet curtain (src/transition.ts), which covers the menu as it closes.
   Reduced motion: the index simply appears and disappears. */
import {useEffect,useLayoutEffect,useRef,useState} from 'react';import {useLocation,useNavigate} from 'react-router-dom';import gsap from 'gsap';
import {PAGES,path,resolve,Lang,PageKey} from '../i18n/routes';import {NAV,UI} from '../i18n/messages';import {go} from '../transition';import {lockScroll} from '../scroll';import type {Slot} from '../slots';
export {go} from '../transition';
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const pad=(n:number)=>String(n).padStart(2,'0');
const ITEMS=PAGES.filter(k=>k!=='quote'&&k!=='production'&&k!=='media') as PageKey[];/* Production and Media open from the split (home 08, Media Services) *//* the quote request is the button at the bottom of the menu */
/* DRAFT one-liners shown under the preview, to be reviewed by the owner */
const BLURB:Record<Lang,Partial<Record<PageKey,string>>>={
en:{home:'The whole station, one long scroll.',about:'Who we are, what we stand for.',radio:'On air now and the weekly schedule.',tv:'Our shows, from Le Journal to YAHBAD.',news:'What is happening on campus.',events:'Dates to keep, events to film.',podcasts:'Conversations to watch or listen to.',music:'Our music page, coming soon.',team:'The people behind the mic and the camera.',services:'Two sides: Production and Media.',contact:'Write to us, call us, find us.'},
fr:{home:'Toute la station, en un long défilement.',about:'Qui nous sommes, ce que nous défendons.',radio:'En direct et la grille de la semaine.',tv:'Nos émissions, du Journal à YAHBAD.',news:'Ce qui se passe sur le campus.',events:'Les dates à retenir, les événements à filmer.',podcasts:'Des conversations à voir ou écouter.',music:'Notre page musique, bientôt.',team:'Les visages derrière le micro et la caméra.',services:'Deux faces : Production et Média.',contact:'Écrivez-nous, appelez-nous, venez nous voir.'}};
const T={en:{menu:'Menu',close:'Close',index:'Index',pages:'pages',quote:'Request a quote',esc:'Esc to close',soon:'Photo to come'},
fr:{menu:'Menu',close:'Fermer',index:'Sommaire',pages:'pages',quote:'Demander un devis',esc:'Échap pour fermer',soon:'Photo à venir'}};
/* Preview photo: its own slot menu.<page> first, then a photo the site already has for that page. */
const FALLBACK:Partial<Record<PageKey,string>>={about:'about.main',tv:'home.shows.1',services:'services.weddings.photo',home:'home.moments.1'};
let slotCache:Promise<Record<string,Slot>>|null=null;
const loadSlots=()=>slotCache??=fetch('/api/slots').then(r=>r.ok?r.json():{}).catch(()=>({}));

export default function Nav({lang}:{lang:Lang}){
const loc=useLocation(),nav=useNavigate(),cur=resolve(loc.pathname),other:Lang=lang==='en'?'fr':'en',t=T[lang];
const [open,setOpen]=useState(false),[shown,setShown]=useState(false),[hov,setHov]=useState<PageKey|null>(null),[slots,setSlots]=useState<Record<string,Slot>>({});
const btn=useRef<HTMLButtonElement>(null),refocus=useRef(false),panel=useRef<HTMLDivElement>(null),tl=useRef<gsap.core.Timeline|null>(null),leaving=useRef(false);
const here=cur?.key??'home',langTo=path(here,other)+(cur?.rest?'/'+cur.rest:'');
const img=(k:PageKey)=>slots['menu.'+k]??(FALLBACK[k]?slots[FALLBACK[k]!]:undefined);

/* route changed (usually under the curtain): drop the menu at once, no exit animation */
useEffect(()=>{if(!open)return;leaving.current=true;tl.current?.kill();setOpen(false);setShown(false)},[loc.pathname]);// eslint-disable-line

/* open: mount, then animate in */
useLayoutEffect(()=>{const p=panel.current;if(!open||!p)return;loadSlots().then(setSlots);
const q=gsap.utils.selector(p);tl.current?.kill();
if(reduced()){gsap.set(p,{clearProps:'all'});return}
tl.current=gsap.timeline()
 .fromTo(p,{clipPath:'inset(100% 0% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.9,ease:'expo.inOut'})
 .fromTo(q('.menu-t > span'),{yPercent:110},{yPercent:0,duration:1.1,ease:'expo.out',stagger:.045},'-=.35')
 .fromTo(q('.menu-n, .menu-top > *, .menu-foot > *'),{opacity:0,y:12},{opacity:1,y:0,duration:.8,ease:'expo.out',stagger:.02},'<.1')
 .fromTo(q('.menu-prev'),{clipPath:'inset(0% 0% 100% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:1,ease:'expo.out'},'<.15')},[open]);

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
 .to(q('.menu-t > span'),{yPercent:-110,duration:.5,ease:'expo.in',stagger:.015})
 .to(q('.menu-n, .menu-top > *, .menu-foot > *, .menu-prev'),{opacity:0,duration:.35,ease:'expo.in'},'<')
 .to(p,{clipPath:'inset(100% 0% 0% 0%)',duration:.63,ease:'expo.inOut'},'-=.25')}

const pick=(to:string)=>(e:React.MouseEvent)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();
if(to===location.pathname){close();go(nav,to);return}/* same page: fold away and glide to the top */
go(nav,to)};/* the curtain unrolls over the open menu; the route change then removes it */
const switchLang=(e:React.MouseEvent)=>{e.preventDefault();localStorage.setItem('lang',other);go(nav,langTo)};
const focusKey=hov??here;

return(<>
<header className="hud"><a className="skip" href="#main">{UI[lang].skip}</a>
<a className="hud-logo" href={path('home',lang)} onClick={pick(path('home',lang))} aria-label="ICT.RTV"><img src="/brand/logo-block.png" alt="ICT.RTV" width="64"/></a></header>
<div className="hud-pill" hidden={shown}>
 <button ref={btn} className="hud-menu" aria-expanded={open} aria-controls="menu" onClick={show}>
  <i className="dot" aria-hidden="true"/><span className="label">{t.menu}</span><span className="hud-cur" aria-hidden="true">{NAV[lang][here]}</span></button>
 <a className="hud-lang label" href={langTo} lang={other} hrefLang={other} onClick={switchLang} aria-label={UI[lang].lang}>{other.toUpperCase()}</a></div>
{shown&&<div id="menu" ref={panel} className="menu" role="dialog" aria-modal="true" aria-label={t.menu} data-lenis-prevent onMouseLeave={()=>setHov(null)}>
 <div className="menu-top"><p className="label">{t.index} · {pad(ITEMS.length)} {t.pages}</p>
  <button className="menu-x label" onClick={()=>close()}>{t.close}<span aria-hidden="true"> ✕</span></button></div>
 <nav aria-label="Main" className="menu-nav"><ol className={'menu-list'+(hov?' is-hov':'')}>
  {ITEMS.map((k,i)=>{const to=path(k,lang);return(<li key={k} className={hov===k?'on':''}>
   <a href={to} onClick={pick(to)} aria-current={here===k?'page':undefined} onMouseEnter={()=>setHov(k)} onFocus={()=>setHov(k)}>
    <span className="label menu-n">{pad(i+1)}</span><span className="menu-t"><span>{k==='home'?'ICT.RTV':NAV[lang][k]}</span></span></a></li>)})}</ol></nav>
 <figure className="menu-prev" aria-hidden="true">
  {ITEMS.map((k,i)=>{const s=img(k);return(<div key={k} className={'menu-img'+(k===focusKey?' on':'')+(s?'':' empty')}>
   {s?<img src={s.path} alt="" loading="lazy"/>:<><strong>{pad(i+1)}</strong><span className="label">{t.soon}</span></>}</div>)})}
  <figcaption><span className="label">{pad(ITEMS.indexOf(focusKey)+1)} — {focusKey==='home'?'ICT.RTV':NAV[lang][focusKey]}</span><span>{BLURB[lang][focusKey]}</span></figcaption></figure>
 <div className="menu-foot">
  <a className="block btn" href={path('quote',lang)} onClick={pick(path('quote',lang))}>{t.quote}</a>
  <p className="menu-lang label">{(['en','fr'] as Lang[]).map(l=>l===lang?<span key={l} aria-current="true">{l.toUpperCase()}</span>
   :<a key={l} href={langTo} lang={l} hrefLang={l} onClick={switchLang}>{l.toUpperCase()}</a>)}</p>
  <p className="label menu-esc">{t.esc}</p></div>
</div>}
</>)}
