import {existsSync} from 'node:fs';import {resolve as rp} from 'node:path';import {imageSrcset} from './media';
import {resolve,path,PAGES,LANGS,Lang,PageKey,authorPath} from '../src/i18n/routes';import {NAV,pageTitle} from '../src/i18n/messages';import {db} from './db';import {P_SERVICES,pick} from '../src/data/production';import {buildProdContent,prodOverridesFrom} from '../src/data/prodContent';
import {DEFAULT_AUTHOR,getAuthor,authorForItem,authorHasArticles,authorsList,authorArticles,cleanSources,cleanTags,bodyWordCount,doualaIso,hasTranslation,policyFor,mediaInfo} from './editorial';
import {CATS,PKGS,DEFAULTS} from '../src/data/services';
export const SITE=(process.env.SITE_URL||'http://localhost:3001').replace(/\/$/,'');
export const hasDist=existsSync(rp('dist','index.html'));
/* Descriptions use only facts supplied by the owner (brand guidelines, price list). FR = draft to review. */
const D:Record<Lang,Partial<Record<PageKey,string>>>={
en:{home:'ICT.RTV is the student web media of ICT University: the news that matters to young Cameroonians, in French and English.',about:'ICT.RTV is the student web media of ICT University, made by Gen Z for young Cameroonians.',
services:'Photo, video and live-streaming packages for weddings, birthdays, meetings, conferences and concerts. Starting prices in FCFA.',production:'ICT.RTV Creatives: a creative production & communication studio — audiovisual production, digital communication, graphic design and branding, web design, creative packages and event coverage.',media:'ICT.RTV Media: programmes, shows, podcasts, campus news, events and music.',news:'News and announcements from ICT.RTV.',events:'Upcoming and past ICT.RTV events.',podcasts:'ICT.RTV podcasts and video content.',team:'The people behind ICT.RTV.',tv:'ICT.RTV shows.',radio:'ICT.RTV programmes.',music:'The ICT.RTV Music page — reserved for a future phase.',contact:'Contact ICT.RTV.',quote:'Request a personalised quotation for your event coverage.',policy:'How ICT.RTV reports, corrects and publishes its news.'},
fr:{home:'ICT.RTV est le web média étudiant d’ICT University : l’actualité qui compte pour les jeunes Camerounais, en français et en anglais.',about:'ICT.RTV est le web média étudiant d’ICT University, fait par la Gen Z pour les jeunes Camerounais.',
services:'Forfaits photo, vidéo et diffusion en direct pour mariages, anniversaires, réunions, conférences et concerts. Prix de départ en FCFA.',production:'ICT.RTV Créatifs : studio de production créative & de communication — production audiovisuelle, communication digitale, design graphique et branding, création web, packs créatifs et couverture d’événements.',media:'ICT.RTV Média : programmes, émissions, podcasts, actualité du campus, événements et musique.',news:'Actualités et annonces d’ICT.RTV.',events:'Événements ICT.RTV à venir et passés.',podcasts:'Podcasts et contenus vidéo d’ICT.RTV.',team:'Les personnes derrière ICT.RTV.',tv:'Les émissions d’ICT.RTV.',radio:'Les programmes d’ICT.RTV.',music:'La page Musique d’ICT.RTV — réservée à une prochaine phase.',contact:'Contacter ICT.RTV.',quote:'Demandez un devis personnalisé pour la couverture de votre événement.',policy:'Comment ICT.RTV enquête, corrige et publie son actualité.'}};
const esc=(s:string)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const tr=(o:any,l:Lang):string=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const ld=(o:object)=>`<script type="application/ld+json">${JSON.stringify(o).replace(/</g,'\\u003c')}</script>`;
const OFFICIAL_SOCIAL:Record<string,string>={facebook:'https://www.facebook.com/ICT.RTVWeb',instagram:'https://www.instagram.com/ict.rtv/',youtube:'https://www.youtube.com/@ICT-RTV',tiktok:'https://www.tiktok.com/@ictrtv',x:'https://x.com/ICTRTV',threads:'https://www.threads.net/@ict.rtv',snapchat:'https://www.snapchat.com/add/ictrtv'};
function socialUrls(){const map={...OFFICIAL_SOCIAL};try{for(const r of db.prepare("SELECT key,value FROM settings WHERE key IN ('facebook','instagram','youtube','tiktok')").all() as any[]){if(r.value&&/^https?:\/\/\S+$/i.test(r.value))map[r.key]=r.value}}catch{}return Object.values(map)}
const ORG:Record<string,unknown>={'@type':'NewsMediaOrganization',name:'ICT.RTV',url:SITE,logo:{'@type':'ImageObject',url:SITE+'/brand/logo-avatar.png',width:800,height:800}};
/* Official contact details from the admin (Réglages) are added to the Organization only when entered. */
function contactLd():Record<string,unknown>{try{const rows=db.prepare("SELECT key,value FROM settings WHERE key IN ('email','phone')").all() as any[];const o:Record<string,unknown>={};for(const r of rows){if(r.value&&r.key==='email'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.value))o.email=r.value;if(r.value&&r.key==='phone')o.telephone=r.value}return o}catch{return {}}}
function publisherLd():Record<string,unknown>{return {...ORG,...contactLd(),'@id':SITE+'/#organization',sameAs:socialUrls()}}
const PUBLISHER_REF={'@id':SITE+'/#organization'};
const logoImg=SITE+'/brand/logo-avatar.png';
const ytRe=/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
const ytOf=(u:unknown)=>{const s=String(u||'');return s.match(ytRe)?.[1]||(/^[A-Za-z0-9_-]{11}$/.test(s)?s:undefined)};
function videoLd(o:{name:string;description:string;thumbnailUrl:string;uploadDate?:string|null;url:string;inLanguage:Lang;yt?:string;mp4?:string}){
 const v:Record<string,unknown>={'@context':'https://schema.org','@type':'VideoObject',name:o.name,description:o.description,thumbnailUrl:[o.thumbnailUrl],
  uploadDate:doualaIso(o.uploadDate),inLanguage:o.inLanguage,publisher:publisherLd(),url:o.url};
 if(o.yt)v.embedUrl=`https://www.youtube-nocookie.com/embed/${o.yt}`;
 if(o.mp4)v.contentUrl=SITE+o.mp4;
 return v
}
function crumbLd(items:{name:string;url:string}[]){return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((it,i)=>({'@type':'ListItem',position:i+1,name:it.name,item:it.url}))}}
type HeadOpts={lang:Lang;status?:number;title:string;desc:string;canonical?:string;img?:string;imgAlt?:string;imgW?:number;imgH?:number;type?:string;article?:{published?:string;modified?:string;section?:string};hreflang?:{en?:string;fr?:string};jsonLd?:object[];headExtra?:string;noindex?:boolean};
function page(o:HeadOpts):{html:string;lang:Lang;status:number}{
 const lang=o.lang,status=o.status??200,title=o.title,desc=o.desc;
 if(status===404||o.noindex)return {lang,status,html:`<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex">`};
 const u=o.canonical||SITE+'/'+lang;
 const hrefl=o.hreflang?.en&&o.hreflang?.fr?`<link rel="alternate" hreflang="en" href="${esc(o.hreflang.en)}"><link rel="alternate" hreflang="fr" href="${esc(o.hreflang.fr)}"><link rel="alternate" hreflang="x-default" href="${esc(o.hreflang.fr)}">`:'';
 const img=o.img||logoImg,imgAlt=o.imgAlt||title,hasBoth=!!(o.hreflang?.en&&o.hreflang?.fr);/* Google Search Console tag: once in index.html <head> (kept by buildPage on every page) */
 let html=`<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="max-image-preview:large, max-snippet:-1, max-video-preview:-1"><link rel="canonical" href="${esc(u)}">`+hrefl+
 `<link rel="alternate" type="application/rss+xml" title="ICT.RTV — ${lang==='fr'?'Français':'English'}" href="${esc(SITE+'/'+lang+'/rss.xml')}">`+
 `<meta property="og:type" content="${esc(o.type||'website')}"><meta property="og:site_name" content="ICT.RTV"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(u)}"><meta property="og:image" content="${esc(img)}"><meta property="og:image:alt" content="${esc(imgAlt)}">`+
 (o.imgW?`<meta property="og:image:width" content="${o.imgW}">`:'')+(o.imgH?`<meta property="og:image:height" content="${o.imgH}">`:'')+
 `<meta property="og:locale" content="${lang==='fr'?'fr_FR':'en_GB'}">`+(hasBoth?`<meta property="og:locale:alternate" content="${lang==='fr'?'en_GB':'fr_FR'}">`:'')+
 (o.article&&(o.article.published||o.article.modified||o.article.section)?`${o.article.published?`<meta property="article:published_time" content="${esc(o.article.published)}">`:''}${o.article.modified?`<meta property="article:modified_time" content="${esc(o.article.modified)}">`:''}${o.article.section?`<meta property="article:section" content="${esc(o.article.section)}">`:''}`:'')+
 `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}"><meta name="twitter:image:alt" content="${esc(imgAlt)}">`+
 (o.headExtra||'')+(o.jsonLd||[]).map(ld).join('');
 return {html,lang,status}}
function notFound(lang:Lang):{html:string;lang:Lang;status:number}{return {lang,status:404,html:`<title>${esc(lang==='fr'?'Page introuvable':'Page not found')} · ICT.RTV</title><meta name="description" content="${esc(lang==='fr'?'La page demandée n’existe pas ou a été déplacée.':'The requested page does not exist or has moved.')}"><meta name="robots" content="noindex">`}}
const abs=(u:string)=>u?SITE+u:'';
const NEWS_FIELDS=['title','body'],EVENT_FIELDS=['title','description'],SHOW_FIELDS=['name','description'];
/* Indexing hygiene: empty list pages (no published content yet) and the reserved Music page stay 200 for visitors
   but are noindex and left out of the sitemap until they have real content. EN pages count only complete translations. */
const liveRows=(type:string)=>{try{return db.prepare("SELECT live_data data FROM items WHERE type=? AND live_at IS NOT NULL").all(type) as any[]}catch{return []}};
const liveCount=(type:string)=>liveRows(type).length;
const liveTrCount=(type:string,fields:string[],lang:Lang)=>liveRows(type).filter(r=>{try{return hasTranslation(typeof r.data==='string'?JSON.parse(r.data):r.data,fields,lang)}catch{return false}}).length;
const LIST_CFG:Record<string,{type:string;fields?:string[]}>={news:{type:'news',fields:NEWS_FIELDS},events:{type:'events',fields:EVENT_FIELDS},podcasts:{type:'podcasts'},radio:{type:'radio'},tv:{type:'shows',fields:SHOW_FIELDS},team:{type:'team'}};
const listIndexable=(key:string,lang:Lang):boolean=>{
 if(key==='music')return false;
 const c=LIST_CFG[key];if(!c)return true;
 return c.fields?liveTrCount(c.type,c.fields,lang)>0:liveCount(c.type)>0;
};
const authorEnArticles=(slug:string)=>authorArticles(slug).filter(r=>{try{return hasTranslation(typeof r.data==='string'?JSON.parse(r.data):r.data,NEWS_FIELDS,'en')}catch{return false}}).length;
type HeadResult={html:string;lang:Lang;status:number;redirect?:string};
const LCP_PRELOAD=(key:string)=>{if(key!=='home'&&key!=='production'&&key!=='media')return '';const slotId=key==='production'?'split.production':'split.media',r=db.prepare("SELECT m.path,m.thumb_path,m.kind FROM media_slots s JOIN media_assets m ON m.id=s.asset_id WHERE s.slot_id=?").get(slotId) as any;
 const path=r?.kind==='image'?r.path:(key==='production'?'/production/svc-audiovisual.webp':'/placeholders/split-media.jpg'),thumb=r?.kind==='image'&&r.thumb_path?r.thumb_path:null;
 const sizes=key==='home'?'(max-width: 700px) 100vw, 85vw':'100vw',srcset=imageSrcset(path,thumb);
 if(srcset)return `${thumb?`<link rel="preload" as="image" href="${esc(thumb)}" media="(max-width: 700px)" fetchpriority="high">`:''}<link rel="preload" as="image" imagesrcset="${esc(srcset)}" imagesizes="${sizes}" media="(min-width: 701px)" fetchpriority="high">`;
 return thumb?`<link rel="preload" as="image" href="${esc(thumb)}" media="(max-width: 700px)" fetchpriority="high"><link rel="preload" as="image" href="${esc(path)}" media="(min-width: 701px)" fetchpriority="high">`:`<link rel="preload" as="image" href="${esc(path)}" fetchpriority="high">`};
export function head(url:string):HeadResult{
 const p=url.split('?')[0];
 if(p.startsWith('/admin'))return {lang:'fr',status:200,html:'<title>Administration · ICT.RTV</title><meta name="robots" content="noindex,nofollow">'};
 /* Author pages: /fr/auteurs/<slug>, /en/authors/<slug> (only authors with at least one published news item). */
 const am=p.match(/^\/(fr|en)\/(?:auteurs|authors)\/([^/]+)\/?$/);
 if(am){const lang=am[1] as Lang,slug=decodeURIComponent(am[2]);
  if(!authorHasArticles(slug))return notFound(lang);
  const author=getAuthor(slug);if(!author)return notFound(lang);
  const bio=(author.bio?.[lang]||'').trim(),role=(author.role?.[lang]||'').trim();
  const desc=(bio||role||(lang==='fr'?`Articles publiés par ${author.name} sur ICT.RTV.`:`Articles published by ${author.name} on ICT.RTV.`)).replace(/\s+/g,' ').slice(0,200);
  const u=SITE+authorPath(lang,slug),fr=SITE+authorPath('fr',slug),en=SITE+authorPath('en',slug);
  const img=author.media?.path?abs(author.media.path):logoImg;
  const person:Record<string,unknown>={'@type':slug===DEFAULT_AUTHOR?'Organization':'Person',name:author.name,url:u,image:img};if(role)person.jobTitle=role;if(bio)person.description=bio;
  const hasEn=authorEnArticles(slug)>0;
  return page({lang,noindex:lang==='en'&&!hasEn,title:`${author.name} · ${lang==='fr'?'Auteur':'Author'} · ICT.RTV`,desc,canonical:u,img,imgAlt:author.name,type:'profile',hreflang:hasEn?{fr,en}:{},jsonLd:[person,crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].team,url:SITE+path('team',lang)},{name:author.name,url:u}])]})}
 const r=resolve(p.replace(/\/$/,'')||'/');if(!r)return notFound(p.startsWith('/en/')?'en':'fr');
 const {lang,key,rest}=r,other:Lang=lang==='en'?'fr':'en';
 if(key==='policy'){const text=policyFor(lang);if(!text)return notFound(lang);
  const u=SITE+path('policy',lang),frText=policyFor('fr'),enText=policyFor('en');
  const desc=text.replace(/\s+/g,' ').slice(0,180);
  return page({lang,title:`${NAV[lang].policy} · ICT.RTV`,desc,canonical:u,type:'website',hreflang:{fr:frText?SITE+path('policy','fr'):undefined,en:enText?SITE+path('policy','en'):undefined},jsonLd:[crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].policy,url:u}])]})}
 let title=`${pageTitle(lang,key)} · ICT.RTV`,desc=D[lang][key]||D[lang].home!,img=logoImg,imgAlt='',imgW=0,imgH=0,type='website',article:HeadOpts['article']=undefined,customHreflang:HeadOpts['hreflang']=undefined;
 const jsonLd:object[]=[];let headExtra=LCP_PRELOAD(key);
 const baseFr=SITE+path(key,'fr')+(rest?'/'+rest:''),baseEn=SITE+path(key,'en')+(rest?'/'+rest:'');
 if(key==='home'){
  headExtra=`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':[publisherLd(),{'@type':'WebSite','@id':SITE+'/#website',name:'ICT.RTV',url:SITE,inLanguage:['fr','en'],publisher:PUBLISHER_REF}]}).replace(/</g,'\\u003c')}</script>`+headExtra;
  customHreflang={fr:SITE+'/fr',en:SITE+'/en'};
 } else if(key==='news'&&rest&&key==='news'){
  const a=db.prepare("SELECT i.live_data data,i.live_date date,i.live_at updated_at,i.slug,m.id mid,m.path mp,m.thumb_path mt,m.credit mc FROM items i LEFT JOIN media_assets m ON m.id=i.live_media_id WHERE i.type='news' AND i.slug=? AND i.live_at IS NOT NULL").get(rest) as any;
  if(!a)return notFound(lang);
  const d=JSON.parse(a.data);if(lang==='en'&&!hasTranslation(d,NEWS_FIELDS,'en'))return {lang,status:302,html:'',redirect:path('news',lang)};
  title=`${tr(d.seo_title,lang)||tr(d.title,lang)} · ICT.RTV`;desc=(tr(d.seo_description,lang)||tr(d.excerpt,lang)||tr(d.body,lang).replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').slice(0,200)||desc;type='article';
  if(a.mp&&!/\.mp4$/i.test(a.mp)){img=SITE+a.mp;const dim=mediaInfo(a.mid);if(dim){imgW=dim.w;imgH=dim.h}}
  imgAlt=tr(d.image_alt,lang)||tr(d.title,lang)||title;
  const pub=doualaIso(a.date),mod=doualaIso(a.updated_at||a.date)||pub;
  article={published:pub,modified:mod,section:tr(d.category,lang)||undefined};
  const author=authorForItem(d),authorUrl=SITE+authorPath(lang,author.slug);
  const authorLd:{[k:string]:unknown}={['@type']:author.slug===DEFAULT_AUTHOR?'Organization':'Person',name:author.name,url:authorUrl};
  const cs=cleanSources(d.sources).sources;
  const imgObj:Record<string,unknown>={'@type':'ImageObject',url:img};if(imgW){imgObj.width=imgW;imgObj.height=imgH}
  const tags=cleanTags(d.tags);const wc=bodyWordCount(d,lang);
  const na:Record<string,unknown>={'@context':'https://schema.org','@type':'NewsArticle',mainEntityOfPage:{'@type':'WebPage','@id':SITE+path('news',lang)+'/'+rest},headline:tr(d.title,lang),description:desc,image:[imgObj],datePublished:pub,dateModified:mod,author:authorLd,publisher:publisherLd(),inLanguage:lang,articleSection:tr(d.category,lang)||undefined,url:SITE+path('news',lang)+'/'+rest,...(wc?{wordCount:wc}:{}),...(tags.length?{keywords:tags.join(', ')}:{})};
  if(cs.length)na.citation=cs.map(s=>{const c:Record<string,unknown>={'@type':'CreativeWork',name:s.title||s.name};if(s.name)c.author={'@type':'Organization',name:s.name};if(s.url)c.url=s.url;if(s.date)c.datePublished=s.date;return c});
  jsonLd.push(na,crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].news,url:SITE+path('news',lang)},{name:tr(d.title,lang),url:SITE+path('news',lang)+'/'+rest}]));
  const hasFr=hasTranslation(d,NEWS_FIELDS,'fr'),hasEn=hasTranslation(d,NEWS_FIELDS,'en');customHreflang=hasFr&&hasEn?{fr:baseFr,en:baseEn}:{};
 }
 if(key==='events'&&rest){
  const e=db.prepare("SELECT i.live_data data,i.live_date date,i.live_at updated_at,m.id mid,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.live_media_id WHERE i.type='events' AND i.slug=? AND i.live_at IS NOT NULL").get(rest) as any;
  if(!e)return notFound(lang);
  const d=JSON.parse(e.data);if(lang==='en'&&!hasTranslation(d,EVENT_FIELDS,'en'))return {lang,status:302,html:'',redirect:path('events',lang)};
  title=`${tr(d.title,lang)} · ICT.RTV`;desc=tr(d.description,lang).replace(/\s+/g,' ').slice(0,200)||desc;if(e.mp&&!/\.mp4$/i.test(e.mp)){img=SITE+e.mp;const dim=mediaInfo(e.mid);if(dim){imgW=dim.w;imgH=dim.h}}
  jsonLd.push({'@context':'https://schema.org','@type':'Event',name:tr(d.title,lang),startDate:doualaIso(e.date),location:d.location?{'@type':'Place',name:d.location}:undefined,image:img,inLanguage:lang,description:desc,url:SITE+path('events',lang)+'/'+rest});
  {const evYt=ytOf(d.video_url),mp4v=e.mp&&/\.mp4$/i.test(e.mp)?e.mp:null;
   if(evYt||mp4v){const hasImg=e.mp&&!/\.mp4$/i.test(e.mp),thumb=hasImg?SITE+(e.mt||e.mp):evYt?`https://i.ytimg.com/vi/${evYt}/hqdefault.jpg`:img;
    jsonLd.push(videoLd({name:tr(d.title,lang),description:desc,thumbnailUrl:thumb,uploadDate:e.date,url:SITE+path('events',lang)+'/'+rest,inLanguage:lang,yt:evYt,mp4:mp4v||undefined}))}}
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].events,url:SITE+path('events',lang)},{name:tr(d.title,lang),url:SITE+path('events',lang)+'/'+rest}]));
  const hasFr=hasTranslation(d,EVENT_FIELDS,'fr'),hasEn=hasTranslation(d,EVENT_FIELDS,'en');customHreflang=hasFr&&hasEn?{fr:baseFr,en:baseEn}:{};
 }
 if(key==='production'&&rest){
  const s=buildProdContent(prodOverridesFrom(db)).services.find(x=>x.id===rest);if(!s)return notFound(lang);
  title=`${pick(s.title,lang)} · ICT.RTV`;desc=pick(s.desc,lang).replace(/\s+/g,' ').slice(0,200)||desc;
  jsonLd.push({'@context':'https://schema.org','@type':'Service',name:pick(s.title,lang),description:desc,serviceType:pick(s.title,lang),provider:{'@type':'Organization',name:'ICT.RTV',url:SITE},areaServed:'CM',inLanguage:lang,url:SITE+path('production',lang)+'/'+rest});
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].production,url:SITE+path('production',lang)},{name:pick(s.title,lang),url:SITE+path('production',lang)+'/'+rest}]));
  customHreflang={fr:baseFr,en:baseEn};
 }
 if(key==='tv'&&rest){
  const e=db.prepare("SELECT i.live_data data,i.live_date date,i.live_at updated_at,m.id mid,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.live_media_id WHERE i.type='shows' AND i.slug=? AND i.live_at IS NOT NULL").get(rest) as any;
  if(!e)return notFound(lang);
  const d=JSON.parse(e.data);if(lang==='en'&&!hasTranslation(d,SHOW_FIELDS,'en'))return {lang,status:302,html:'',redirect:path('tv',lang)};
  title=`${tr(d.name,lang)} · ICT.RTV`;desc=tr(d.description,lang).replace(/\s+/g,' ').slice(0,200)||desc;if(e.mp&&!/\.mp4$/i.test(e.mp)){img=SITE+e.mp;const dim=mediaInfo(e.mid);if(dim){imgW=dim.w;imgH=dim.h}}
  jsonLd.push({'@context':'https://schema.org','@type':'TVSeries',name:tr(d.name,lang),description:desc,image:img,creator:{'@type':'Organization',name:'ICT.RTV'},inLanguage:lang,url:SITE+path('tv',lang)+'/'+rest});
  const vid=ytOf(d.video_url),mp4v=e.mp&&/\.mp4$/i.test(e.mp)?e.mp:null;
  if(vid||mp4v){const hasImg=e.mp&&!/\.mp4$/i.test(e.mp),thumb=hasImg?SITE+(e.mt||e.mp):vid?`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`:img;
   jsonLd.push(videoLd({name:tr(d.name,lang),description:desc,thumbnailUrl:thumb,uploadDate:e.date,url:SITE+path('tv',lang)+'/'+rest,inLanguage:lang,yt:vid,mp4:mp4v||undefined}))}
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].tv,url:SITE+path('tv',lang)},{name:tr(d.name,lang),url:SITE+path('tv',lang)+'/'+rest}]));
  const hasFr=hasTranslation(d,SHOW_FIELDS,'fr'),hasEn=hasTranslation(d,SHOW_FIELDS,'en');customHreflang=hasFr&&hasEn?{fr:baseFr,en:baseEn}:{};
 }
 if(key==='podcasts'&&!rest){
  const rows=db.prepare("SELECT i.live_data data,i.live_date date,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.live_media_id WHERE i.type='podcasts' AND i.live_at IS NOT NULL ORDER BY i.live_date DESC,i.id DESC").all() as any[];
  const vids=rows.map(r=>{const d=JSON.parse(r.data),vid=ytOf(d.video_url),mp4v=r.mp&&/\.mp4$/i.test(r.mp)?r.mp:null;if(!vid&&!mp4v)return null;
   const hasImg=r.mp&&!/\.mp4$/i.test(r.mp),thumb=hasImg?SITE+(r.mt||r.mp):vid?`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`:img;
   return videoLd({name:tr(d.title,lang),description:tr(d.description,lang).replace(/\s+/g,' ').slice(0,300),thumbnailUrl:thumb,uploadDate:r.date,url:SITE+path('podcasts',lang),inLanguage:lang,yt:vid,mp4:mp4v||undefined})}).filter(Boolean);
  if(vids.length)jsonLd.push(...vids as object[]);
 }
 if(key==='services'&&!rest){
  /* Offer catalog with the real starting prices (admin > Tarifs, FCFA defaults otherwise). */
  const saved=(()=>{try{const r=db.prepare("SELECT value FROM settings WHERE key='prices'").get() as any;return r?JSON.parse(r.value):{}}catch{return {}}})();
  const offers:Record<string,unknown>[]=[];
  for(const c of CATS){const vals=Array.isArray(saved[c.id])?saved[c.id]:DEFAULTS[c.id];PKGS[lang].forEach((name,i)=>{const price=Number(vals?.[i]);if(price>0)offers.push({'@type':'Offer',name:`${name} — ${pick(c,lang)}`,category:pick(c,lang),price,priceCurrency:'XAF',availability:'https://schema.org/InStock',url:SITE+path(key,lang)})})}
  if(offers.length)jsonLd.push({'@context':'https://schema.org','@type':'Service',name:NAV[lang][key],description:desc,serviceType:NAV[lang][key],provider:publisherLd(),areaServed:'CM',inLanguage:lang,url:SITE+path(key,lang),hasOfferCatalog:{'@type':'OfferCatalog',name:NAV[lang][key],itemListElement:offers}});
 }
 if(key==='production'&&!rest)jsonLd.push({'@context':'https://schema.org','@type':'WebPage',name:pageTitle(lang,key),description:desc,url:SITE+path(key,lang),inLanguage:lang,isPartOf:{'@type':'WebSite','@id':SITE+'/#website',name:'ICT.RTV',url:SITE}});
 if(key==='media'&&!rest)jsonLd.push({'@context':'https://schema.org','@type':'CollectionPage',name:pageTitle(lang,key),description:desc,url:SITE+path(key,lang),inLanguage:lang,isPartOf:{'@type':'WebSite','@id':SITE+'/#website',name:'ICT.RTV',url:SITE}});
 const frIdx=listIndexable(key,'fr'),enIdx=listIndexable(key,'en');
 if(!customHreflang)customHreflang=frIdx&&enIdx?{fr:baseFr,en:baseEn}:{fr:frIdx?baseFr:undefined,en:enIdx?baseEn:undefined};
 const noindex=!rest&&!(lang==='en'?enIdx:frIdx);
 const canonical=SITE+path(key,lang)+(rest?'/'+rest:'');
 if(key!=='home'&&!jsonLd.some(x=>(x as any)['@type']==='BreadcrumbList'))
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang][key],url:canonical}]));
 return page({lang,noindex,title,desc,canonical,img,imgAlt,imgW:imgW||undefined,imgH:imgH||undefined,type,article,hreflang:customHreflang,jsonLd,headExtra});
}
/* ---- Sitemaps and RSS (step 4) ---- */
const xmlEsc=(s:unknown)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
type Alts={fr:string;en:string}|null;
const altLinks=(a:Alts)=>a&&a.fr&&a.en?`<xhtml:link rel="alternate" hreflang="fr" href="${xmlEsc(a.fr)}"/><xhtml:link rel="alternate" hreflang="en" href="${xmlEsc(a.en)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${xmlEsc(a.fr)}"/>`:'';
const urlNode=(loc:string,lastmod?:string,alts?:Alts)=>`<url><loc>${xmlEsc(loc)}</loc>${lastmod?`<lastmod>${xmlEsc(lastmod)}</lastmod>`:''}${altLinks(alts||null)}</url>`;
const lastOf=(rows:any[])=>{let best=0;for(const r of rows){const iso=doualaIso(r.updated_at||r.date);const t=iso?Date.parse(iso):NaN;if(!Number.isNaN(t)&&t>best)best=t}return best?doualaIso(new Date(best).toISOString()):undefined};
const parseData=(s:string)=>{try{return JSON.parse(s)}catch{return {}}};
export function sitemap():string{const urls:string[]=[];
 /* real lastmod for list pages driven by published items (news, events, shows, podcasts, radio, team) */
 const listLm:Record<string,string|undefined>={};for(const [k,t] of Object.entries({news:'news',events:'events',tv:'shows',podcasts:'podcasts',radio:'radio',team:'team'}))
  listLm[k]=lastOf(db.prepare('SELECT live_at updated_at,live_date date FROM items WHERE type=? AND live_at IS NOT NULL').all(t) as any[]);
 /* static pages: bilingual pair with reciprocal alternates; policy only for languages whose text is published */
 for(const k of PAGES){
  if(k==='policy'){const fr=policyFor('fr')?SITE+path(k,'fr'):'',en=policyFor('en')?SITE+path(k,'en'):'';const alts=fr&&en?{fr,en}:null;if(fr)urls.push(urlNode(fr,undefined,alts));if(en)urls.push(urlNode(en,undefined,alts));continue}
  const frOk=listIndexable(k,'fr'),enOk=listIndexable(k,'en');if(!frOk&&!enOk)continue;
  const fr=SITE+path(k,'fr'),en=SITE+path(k,'en'),lm=listLm[k];const alts=frOk&&enOk?{fr,en}:null;
  if(frOk)urls.push(urlNode(fr,lm,alts));if(enOk)urls.push(urlNode(en,lm,alts))}
 /* production service detail pages (FR/EN pair) */
 for(const s of P_SERVICES){const fr=`${SITE}${path('production','fr')}/${s.id}`,en=`${SITE}${path('production','en')}/${s.id}`;urls.push(urlNode(fr,undefined,{fr,en}),urlNode(en,undefined,{fr,en}))}
 /* author pages: only authors with at least one published news item; EN page only with a complete EN article */
 for(const a of authorsList()){if(!authorHasArticles(a.slug))continue;const hasEn=authorEnArticles(a.slug)>0,fr=SITE+authorPath('fr',a.slug),en=SITE+authorPath('en',a.slug),lm=lastOf(authorArticles(a.slug));const alts=hasEn?{fr,en}:null;urls.push(urlNode(fr,lm,alts));if(hasEn)urls.push(urlNode(en,lm,alts))}
 /* news, events and shows detail pages: real lastmod, alternates only when both languages are genuine translations */
 const items=db.prepare("SELECT type,slug,live_date date,live_at updated_at,live_data data FROM items WHERE live_at IS NOT NULL AND type IN ('news','events','shows') ORDER BY live_date DESC,id DESC").all() as any[];
 for(const r of items){const key=r.type==='shows'?'tv':r.type,fields=r.type==='news'?NEWS_FIELDS:r.type==='events'?EVENT_FIELDS:SHOW_FIELDS,d=parseData(r.data);const fr=`${SITE}${path(key,'fr')}/${r.slug}`,en=`${SITE}${path(key,'en')}/${r.slug}`;
  const both=hasTranslation(d,fields,'fr')&&hasTranslation(d,fields,'en'),alts=both?{fr,en}:null,lm=doualaIso(r.updated_at||r.date);
  /* FR required; EN page/hreflang/EN sitemap URL only when the English version is complete. */
   urls.push(urlNode(fr,lm,alts));if(both)urls.push(urlNode(en,lm,alts))}
 return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>`}
/* Google News sitemap: articles published in the last 2 days only, max 1 000 URLs, news namespace. */
export function newsSitemap():string{
 const now=Date.now(),twoDays=2*24*3600*1000;
 const rows=db.prepare("SELECT slug,live_date date,live_data data FROM items WHERE type='news' AND live_at IS NOT NULL ORDER BY live_date DESC,id DESC").all() as any[];
 const out:string[]=[];
 for(const r of rows){
  if(out.length>=1000)break;
  const iso=doualaIso(r.date);if(!iso)continue;const t=Date.parse(iso);if(!(t<=now&&now-t<twoDays))continue;
  const d=parseData(r.data);
  for(const l of LANGS){if(out.length>=1000)break;if(!hasTranslation(d,NEWS_FIELDS,l))continue;
   const loc=`${SITE}${path('news',l)}/${r.slug}`;
   out.push(`<url><loc>${xmlEsc(loc)}</loc><news:news><news:publication><news:name>ICT.RTV</news:name><news:language>${l}</news:language></news:publication><news:publication_date>${iso}</news:publication_date><news:title>${xmlEsc(tr(d.title,l))}</news:title></news:news></url>`)}}
 return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${out.join('')}</urlset>`}
const P2=(n:number)=>String(n).padStart(2,'0');
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
/* RSS pubDate in Africa/Douala (+0100). */
function rfc822(d:string|null|undefined):string{
 const iso=doualaIso(d);if(!iso)return '';const t=Date.parse(iso);if(Number.isNaN(t))return '';
 const x=new Date(t+3600_000);
 return `${DOW[x.getUTCDay()]}, ${P2(x.getUTCDate())} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} ${P2(x.getUTCHours())}:${P2(x.getUTCMinutes())}:${P2(x.getUTCSeconds())} +0100`}
/* RSS 2.0 feed per language: only articles that genuinely exist in that language. */
export function rss(lang:Lang):string{
 const now=Date.now();
 const rows=(db.prepare("SELECT slug,live_date date,live_at updated_at,live_data data FROM items WHERE type='news' AND live_at IS NOT NULL ORDER BY live_date DESC,id DESC LIMIT 100").all() as any[])
  .filter(r=>{const iso=doualaIso(r.date);const t=iso?Date.parse(iso):NaN;return Number.isNaN(t)||t<=now});
 const items=rows.filter(r=>hasTranslation(parseData(r.data),NEWS_FIELDS,lang));
 const title=`ICT.RTV — ${lang==='fr'?'Actualités':'News'}`,link=SITE+path('news',lang),self=`${SITE}/${lang}/rss.xml`;
 let maxRow:any=null,maxT=0;for(const r of rows){const iso=doualaIso(r.updated_at||r.date);const t=iso?Date.parse(iso):NaN;if(!Number.isNaN(t)&&t>maxT){maxT=t;maxRow=r}}
 const lastBuild=maxRow?rfc822(maxRow.updated_at||maxRow.date):'';
 const body=items.map(r=>{const d=parseData(r.data),url=`${SITE}${path('news',lang)}/${r.slug}`,pub=rfc822(r.date),author=authorForItem(d).name;
  const desc=(tr(d.excerpt,lang)||tr(d.body,lang).replace(/\s+/g,' ')).slice(0,400),cat=tr(d.category,lang);
  return `<item><title>${xmlEsc(tr(d.title,lang))}</title><link>${xmlEsc(url)}</link><guid isPermaLink="true">${xmlEsc(url)}</guid>${pub?`<pubDate>${pub}</pubDate>`:''}<dc:creator>${xmlEsc(author)}</dc:creator>${cat?`<category>${xmlEsc(cat)}</category>`:''}<description>${xmlEsc(desc)}</description></item>`}).join('');
 return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>${xmlEsc(title)}</title><link>${xmlEsc(link)}</link><description>${xmlEsc(D[lang].news||'')}</description><language>${lang==='fr'?'fr-fr':'en-gb'}</language>${lastBuild?`<lastBuildDate>${lastBuild}</lastBuildDate>`:''}<atom:link href="${xmlEsc(self)}" rel="self" type="application/rss+xml"/>${body}</channel></rss>`}
