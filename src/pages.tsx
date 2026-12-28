import {useEffect,useState} from 'react';import type {Lang,PageKey} from './i18n/routes';import {path} from './i18n/routes';import {NAV,SLOGAN} from './i18n/messages';
import {CATS,PKGS,EXTRA,fcfaFull,DEFAULTS} from './data/services';import {usePrices} from './data/prices';import {QuoteForm,ContactForm} from './components/Forms';import L from './components/L';import {useSlots,SlotImg} from './slots';import {NewsList} from './News';import {Events,Podcasts,Team,Shows,Radio} from './Content';import {ContactInfo,About,Soon} from './Info';import Split from './Split';import {MediaPage} from './Sides';import {ProductionPage} from './Production';
import {bootHere} from './boot';import Breadcrumb,{PageCrumbs,crumbLabel} from './components/Breadcrumb';import NotFound from './components/NotFound';
function PolicyPage({lang}:{lang:Lang}){const p=bootHere()?.policyPage,text=p?.lang===lang?p?.text:'';if(!text)return <NotFound lang={lang}/>;
 return(<main id="main" className="page policy"><Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang].policy}]}/><p className="label">ICT.RTV</p><h1>{NAV[lang].policy}</h1>{text.split(/\n{2,}/).map((para:string,i:number)=><p key={i}>{para}</p>)}</main>)}
const X={en:{tag:'We capture your moments. We preserve your memories.',// official wording
 tagFr:'Nous capturons vos moments. Nous préservons vos souvenirs.',/* DRAFT translation, to review */
 note:'All prices are starting prices and may vary depending on the nature, duration and specific requirements of the event. Additional services or special requests may attract additional charges. Clients are encouraged to contact ICT.RTV for a personalised quotation.',
 from:'From',nego:'Price upon negotiation',quote:'Request a quote',more:'Other services',svc:'Media services',cn:'Contact us',
 cinfo:'Official email, phone numbers and social links will appear here once they are entered in the admin.'},
fr:{tag:'We capture your moments. We preserve your memories.',tagFr:'Nous capturons vos moments. Nous préservons vos souvenirs.',
 note:'Tous les prix sont des prix de départ et peuvent varier selon la nature, la durée et les besoins spécifiques de l’événement. Les services supplémentaires ou demandes spéciales peuvent entraîner des frais additionnels. Contactez ICT.RTV pour un devis personnalisé.',
 from:'À partir de',nego:'Prix à négocier',quote:'Demander un devis',more:'Autres services',svc:'Services médias',cn:'Nous contacter',
 cinfo:'L’e-mail officiel, les numéros et les réseaux sociaux s’afficheront ici une fois saisis dans l’administration.'}};
function ServicesPage({lang}:{lang:Lang}){const x=X[lang],sl=useSlots(),pr=usePrices();
const price=(id:string,i:number)=>fcfaFull((pr[id]?.[i]??DEFAULTS[id][i]),lang);
return(<main id="main" className="page"><PageCrumbs lang={lang} k="services"/><p className="label">ICT.RTV</p><h1>{NAV[lang].services}</h1>
<p className="lead">{lang==='fr'?x.tagFr:x.tag}</p><Split lang={lang} slots={sl} cls="split-page"/><h2 className="sub svc-all">{lang==='fr'?'Toute la grille tarifaire':'Full price list'}</h2><p className="note">{x.note}</p>
{CATS.map(c=>(<section key={c.id} className="cat"><SlotImg s={sl[`services.${c.id}.photo`]} cls="cat-img" alt={c[lang]}/><h2>{c[lang]}</h2><dl>{PKGS[lang].map((n,i)=><div key={i}><dt>{n}</dt><dd className="price">{x.from} {price(c.id,i)}</dd></div>)}</dl>
<L to={`${path('quote',lang)}?cat=${c.id}`} className="block btn">{x.quote} · {c[lang]}</L></section>))}
<section className="cat"><h2>{x.more}</h2><dl>{EXTRA[lang].map((n,i)=><div key={i}><dt>{n}</dt><dd className="price">{x.nego}</dd></div>)}</dl></section></main>)}
export default function Page({k,lang}:{k:PageKey;lang:Lang}){const x=X[lang];
if(k==='home')return null;
if(k==='services')return <ServicesPage lang={lang}/>;
if(k==='production')return <ProductionPage lang={lang}/>;if(k==='media')return <MediaPage lang={lang}/>;
if(k==='news')return <NewsList lang={lang}/>;
if(k==='policy')return <PolicyPage lang={lang}/>;

if(k==='events')return <Events lang={lang}/>;if(k==='podcasts')return <Podcasts lang={lang}/>;if(k==='team')return <Team lang={lang}/>;if(k==='tv')return <Shows lang={lang}/>;
if(k==='about')return <About lang={lang}/>;if(k==='radio')return <Radio lang={lang}/>;if(k==='music')return <Soon k='music' lang={lang}/>;
if(k==='quote')return(<main id="main" className="page"><PageCrumbs lang={lang} k={k}/><h1>{NAV[lang][k]}</h1><QuoteForm lang={lang}/></main>);
if(k==='contact')return(<main id="main" className="page"><PageCrumbs lang={lang} k={k}/><h1>{NAV[lang][k]}</h1><ContactInfo lang={lang}/><ContactForm lang={lang}/></main>);
return(<main id="main" className="page"><PageCrumbs lang={lang} k={k}/><p className="label">ICT.RTV</p><h1>{NAV[lang][k]}</h1></main>)}
