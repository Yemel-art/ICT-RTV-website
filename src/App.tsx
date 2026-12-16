import {Navigate,Route,Routes,useLocation} from 'react-router-dom';
import Nav from './components/Nav';import {LANGS,PAGES,SLUGS,Lang} from './i18n/routes';import Page from './pages';import {useEffect} from 'react';import {resolve} from './i18n/routes';import {NAV} from './i18n/messages';import Admin from './admin/Admin';import {Article} from './News';import {EventDetail,ShowDetail} from './Content';import {ownNav,riseTitle} from './transition';import {startScroll,stopScroll} from './scroll';import {startCursor,stopCursor} from './cursor';import {startFilm,stopFilm,setTone,TONE} from './film';import {startZoom,stopZoom} from './zoom';
export default function App(){const {pathname}=useLocation();const adm=pathname.startsWith('/admin');
useEffect(()=>{if(adm){stopScroll();stopCursor();stopFilm();stopZoom();return}startScroll();startCursor();startFilm();startZoom()},[adm]);
useEffect(()=>{const r=resolve(pathname);if(!(r?.key==='tv'&&r.rest))setTone(TONE.night,.8)},[pathname]);/* every page starts on Night; the home chapters and show pages tint it */
useEffect(()=>{if(!ownNav())requestAnimationFrame(riseTitle)},[pathname]);/* back/forward: title rise only */
useEffect(()=>{const r=resolve(pathname);if(r&&!r.rest)document.title=NAV[r.lang][r.key]+' · ICT.RTV'},[pathname]);
const lang=(pathname.split('/')[1]==='fr'?'fr':'en') as Lang;document.documentElement.lang=lang;
const saved=(localStorage.getItem('lang')==='fr'?'fr':'en') as Lang;
if(pathname.startsWith('/admin'))return <Admin/>;
return(<><Nav lang={lang}/><Routes><Route path="/" element={<Navigate to={`/${saved}`} replace/>}/>
{LANGS.flatMap(l=>PAGES.map(k=><Route key={l+k} path={`/${l}${SLUGS[k][l]?'/'+SLUGS[k][l]:''}`} element={<Page k={k} lang={l}/>}/>))}
{LANGS.map(l=><Route key={'e'+l} path={`/${l}/${SLUGS.events[l]}/:slug`} element={<EventDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'s'+l} path={`/${l}/${SLUGS.tv[l]}/:slug`} element={<ShowDetail lang={l}/>}/>)}
{LANGS.map(l=><Route key={'a'+l} path={`/${l}/${SLUGS.news[l]}/:slug`} element={<Article lang={l}/>}/>)}
<Route path="*" element={<Navigate to={`/${saved}`} replace/>}/></Routes></>)}
