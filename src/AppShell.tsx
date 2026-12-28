/* Shared application tree: used by src/App.tsx in the browser (pages loaded as separate chunks) and by
   src/entry-server.tsx on the server (page components imported eagerly). Effects only run in the browser. */
import {Navigate,Route,Routes,useLocation} from 'react-router-dom';
import type {ComponentType} from 'react';import {Suspense,useEffect} from 'react';
import Nav from './components/Nav';import NotFound from './components/NotFound';import Consent from './components/Consent';import {LANGS,PAGES,SLUGS,Lang,PageKey} from './i18n/routes';import {resolve} from './i18n/routes';import {NAV,pageTitle} from './i18n/messages';import {ownNav,riseTitle} from './transition';import {startScroll,stopScroll} from './scroll';import {startCursor,stopCursor} from './cursor';import {startFilm,stopFilm,setTone,TONE} from './film';import {startZoom,stopZoom} from './zoom';import {bootHere} from './boot';import {Fx} from './components/DotGridWave';
export type AppComps={
 Home:ComponentType<{lang:Lang}>;Page:ComponentType<{k:PageKey;lang:Lang}>;Article:ComponentType<{lang:Lang}>;Author:ComponentType<{lang:Lang}>;
 EventDetail:ComponentType<{lang:Lang}>;ShowDetail:ComponentType<{lang:Lang}>;ServiceDetail:ComponentType<{lang:Lang}>;Admin:ComponentType;
};
/* Preferred language remembered from the language switch; only used for the "/" and unknown-path redirects. */
const savedLang=():Lang=>{try{return localStorage.getItem('lang')==='fr'?'fr':'en'}catch{return 'en'}};
const Loading=()=> <main id="main" className="page"><p>Chargement.</p></main>;
/* Page effects live inside the route Suspense boundary: on a server-rendered page they run only once that boundary is
   hydrated, so startFilm (class/style on photos), riseTitle (guide lines prepended in <main>) and the rest never touch
   server HTML before React has checked it. */
function RouteFx({pathname,adm,lang}:{pathname:string;adm:boolean;lang:Lang}){
useEffect(()=>{if(adm){stopScroll();stopCursor();stopFilm();stopZoom();return}startScroll();startCursor();startFilm();startZoom()},[adm]);
useEffect(()=>{const r=resolve(pathname);if(!(r?.key==='tv'&&r.rest))setTone(TONE.night,.8)},[pathname]);/* every page starts on Night; the home chapters and show pages tint it */
useEffect(()=>{if(!ownNav())requestAnimationFrame(riseTitle)},[pathname]);/* back/forward: title rise only */
useEffect(()=>{const r=resolve(pathname);if(r&&!r.rest)document.title=pageTitle(r.lang,r.key)+' · ICT.RTV'},[pathname]);
useEffect(()=>{document.documentElement.lang=lang},[lang]);
/* The static dotted backdrop also follows the page scroll (CSS --scroll-y, subtle parallax). */
useEffect(()=>{let raf=0;const upd=()=>{raf=0;document.documentElement.style.setProperty('--scroll-y',String(window.scrollY||0)+'px')};const on=()=>{if(!raf)raf=requestAnimationFrame(upd)};
 upd();window.addEventListener('scroll',on,{passive:true});return()=>{window.removeEventListener('scroll',on);cancelAnimationFrame(raf)}},[]);
return null}
export default function AppShell({C}:{C:AppComps}){const {pathname}=useLocation();const adm=pathname.startsWith('/admin');
const lang=(pathname.split('/')[1]==='fr'?'fr':'en') as Lang;
const saved=savedLang();
/* Dot-grid wave animation only on the 3 big pages (Accueil, Production, Média); every other page and the admin
   dashboard keep the plain static dotted backdrop (no animation). */
const r0=resolve(pathname),big=!adm&&!r0?.rest&&(r0?.key==='home'||r0?.key==='media'||r0?.key==='production');
const backdrop=big?<Fx/>:<div className="fx fx-static" aria-hidden="true"/>;
if(adm)return <>{backdrop}<Suspense fallback={<main className="page"><p>Chargement.</p></main>}><C.Admin/><RouteFx pathname={pathname} adm={adm} lang={lang}/></Suspense></>;
const boot=bootHere(),notFound=!!boot?.notFound&&boot.path===pathname;
return(<>{backdrop}<Nav lang={lang}/><Suspense fallback={<Loading/>}>{notFound?<NotFound lang={lang}/>:<Routes><Route path="/" element={<Navigate to={`/${saved}`} replace/>}/>
{LANGS.flatMap(l=>PAGES.map(k=><Route key={l+k} path={`/${l}${SLUGS[k][l]?'/'+SLUGS[k][l]:''}`} element={k==='home'?<C.Home lang={l}/>:<C.Page k={k} lang={l}/>}/>))}
{LANGS.map(l=><Route key={'au'+l} path={`/${l}/${l==='fr'?'auteurs':'authors'}/:slug`} element={<C.Author lang={l}/>}/>)}
{LANGS.map(l=><Route key={'p'+l} path={`/${l}/${SLUGS.production[l]}/:slug`} element={<C.ServiceDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'e'+l} path={`/${l}/${SLUGS.events[l]}/:slug`} element={<C.EventDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'s'+l} path={`/${l}/${SLUGS.tv[l]}/:slug`} element={<C.ShowDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'a'+l} path={`/${l}/${SLUGS.news[l]}/:slug`} element={<C.Article lang={l}/>}/>)}
<Route path="*" element={<NotFound lang={lang}/>}/></Routes>}<RouteFx pathname={pathname} adm={adm} lang={lang}/></Suspense><Consent lang={lang}/></>)}
