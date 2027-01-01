import React from 'react';import {createRoot,hydrateRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';
import '@fontsource/archivo/500.css';import '@fontsource/archivo/800.css';import '@fontsource/chivo-mono/500.css';
import './styles/archivo-expanded.css';import './styles/tokens.css';import './styles/v2.css';import './styles/news.css';import './styles/signal.css';import './styles/typography.css';import App,{preloadRoute} from './App';import {runIntro} from './intro';
runIntro();/* first page of a visit: the logo assembles before the site appears */
/* Public pages arrive server-rendered: hydrate them (after loading the page's own chunk). The admin and the
   unknown-path fallback are client-only: fresh mount. */
const root=document.getElementById('root')!;
const ssr=root.hasChildNodes();
const mount=()=>{const app=<BrowserRouter><App/></BrowserRouter>;if(ssr)hydrateRoot(root,app);else createRoot(root).render(app)};
if(ssr)preloadRoute(location.pathname).then(mount,mount);else mount();
