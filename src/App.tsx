import {Navigate,Route,Routes,useLocation} from 'react-router-dom';
import Nav from './components/Nav';import {LANGS,PAGES,SLUGS,Lang} from './i18n/routes';import Home from './Home';import {lazy,Suspense,useEffect} from 'react';import {resolve} from './i18n/routes';import {NAV} from './i18n/messages';import {ownNav,riseTitle} from './transition';import {startScroll,stopScroll} from './scroll';import {startCursor,stopCursor} from './cursor';import {startFilm,stopFilm,setTone,TONE} from './film';import {startZoom,stopZoom} from './zoom';import {Fx} from './components/DotGridWave';
/* The home page is in the entry bundle; every other page (and the admin) is loaded only when it is opened:
   visitors of the public home do not download the production/forms/pages code. */
const Page=lazy(()=>import('./pages'));
const Article=lazy(()=>import('./News').then(m=>({default:m.Article})));
const EventDetail=lazy(()=>import('./Content').then(m=>({default:m.EventDetail})));
const ShowDetail=lazy(()=>import('./Content').then(m=>({default:m.ShowDetail})));
const ServiceDetail=lazy(()=>import('./Production').then(m=>({default:m.ServiceDetail})));
const Admin=lazy(()=>import('./admin/Admin'));
const Loading=()=> <main id="main" className="page"><p>Chargement.</p></main>;
export default function App(){const {pathname}=useLocation();const adm=pathname.startsWith('/admin');
useEffect(()=>{if(adm){stopScroll();stopCursor();stopFilm();stopZoom();return}startScroll();startCursor();startFilm();startZoom()},[adm]);
useEffect(()=>{const r=resolve(pathname);if(!(r?.key==='tv'&&r.rest))setTone(TONE.night,.8)},[pathname]);/* every page starts on Night; the home chapters and show pages tint it */
useEffect(()=>{if(!ownNav())requestAnimationFrame(riseTitle)},[pathname]);/* back/forward: title rise only */
useEffect(()=>{const r=resolve(pathname);if(r&&!r.rest)document.title=NAV[r.lang][r.key]+' · ICT.RTV'},[pathname]);
const lang=(pathname.split('/')[1]==='fr'?'fr':'en') as Lang;document.documentElement.lang=lang;
const saved=(localStorage.getItem('lang')==='fr'?'fr':'en') as Lang;
/* Dot-grid wave animation only on the 3 big pages (Accueil, Production, Média); every other page and the admin
   dashboard keep the plain static dotted backdrop (no animation). */
const r0=resolve(pathname),big=!adm&&!r0?.rest&&(r0?.key==='home'||r0?.key==='media'||r0?.key==='production');
const backdrop=big?<Fx/>:<div className="fx fx-static" aria-hidden="true"/>;
if(adm)return <>{backdrop}<Suspense fallback={<main className="page"><p>Chargement.</p></main>}><Admin/></Suspense></>;
return(<>{backdrop}<Nav lang={lang}/><Suspense fallback={<Loading/>}><Routes><Route path="/" element={<Navigate to={`/${saved}`} replace/>}/>
{LANGS.flatMap(l=>PAGES.map(k=><Route key={l+k} path={`/${l}${SLUGS[k][l]?'/'+SLUGS[k][l]:''}`} element={k==='home'?<Home lang={l}/>:<Page k={k} lang={l}/>}/>))}
{LANGS.map(l=><Route key={'p'+l} path={`/${l}/${SLUGS.production[l]}/:slug`} element={<ServiceDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'e'+l} path={`/${l}/${SLUGS.events[l]}/:slug`} element={<EventDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'s'+l} path={`/${l}/${SLUGS.tv[l]}/:slug`} element={<ShowDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'a'+l} path={`/${l}/${SLUGS.news[l]}/:slug`} element={<Article lang={l}/>}/>)}
<Route path="*" element={<Navigate to={`/${saved}`} replace/>}/></Routes></Suspense></>)}
