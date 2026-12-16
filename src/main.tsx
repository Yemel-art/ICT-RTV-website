import React from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';
import '@fontsource/archivo/500.css';import '@fontsource/archivo/800.css';import '@fontsource/chivo-mono/500.css';
import '@fontsource-variable/archivo/wdth.css';import './styles/tokens.css';import App from './App';import {runIntro} from './intro';
runIntro();/* first page of a visit: the logo assembles before the site appears */
createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>);
