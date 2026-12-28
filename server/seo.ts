import {existsSync} from 'node:fs';import {resolve as rp} from 'node:path';
import {resolve,path,PAGES,LANGS,Lang,PageKey,authorPath} from '../src/i18n/routes';import {NAV} from '../src/i18n/messages';import {db} from './db';import {P_SERVICES,pick} from '../src/data/production';import {buildProdContent,prodOverridesFrom} from '../src/data/prodContent';
import {DEFAULT_AUTHOR,getAuthor,authorForItem,authorHasArticles,cleanSources,doualaIso,hasTranslation,policyFor,mediaInfo} from './editorial';
export const SITE=(process.env.SITE_URL||'http://localhost:3001').replace(/\/$/,'');
export const hasDist=existsSync(rp('dist','index.html'));
/* Descriptions use only facts supplied by the owner (brand guidelines, price list). FR = draft to review. */
const D:Record<Lang,Partial<Record<PageKey,string>>>={
en:{home:'ICT.RTV is the student web media of ICT University: the news that matters to young Cameroonians, in French and English.',about:'ICT.RTV is the student web media of ICT University, made by Gen Z for young Cameroonians.',
services:'Photo, video and live-streaming packages for weddings, birthdays, meetings, conferences and concerts. Starting prices in FCFA.',production:'ICT.RTV Creatives: a creative production & communication studio — audiovisual production, digital communication, graphic design and branding, web design, creative packages and event coverage.',media:'ICT.RTV Media: programmes, shows, podcasts, campus news, events and music.',news:'News and announcements from ICT.RTV.',events:'Upcoming and past ICT.RTV events.',podcasts:'ICT.RTV podcasts and video content.',team:'The people behind ICT.RTV.',tv:'ICT.RTV shows.',radio:'ICT.RTV programmes.',contact:'Contact ICT.RTV.',quote:'Request a personalised quotation for your event coverage.',policy:'How ICT.RTV reports, corrects and publishes its news.'},
fr:{home:'ICT.RTV est le web média étudiant d’ICT University : l’actualité qui compte pour les jeunes Camerounais, en français et en anglais.',about:'ICT.RTV est le web média étudiant d’ICT University, fait par la Gen Z pour les jeunes Camerounais.',
services:'Forfaits photo, vidéo et diffusion en direct pour mariages, anniversaires, réunions, conférences et concerts. Prix de départ en FCFA.',production:'ICT.RTV Créatifs : studio de production créative & de communication — production audiovisuelle, communication digitale, design graphique et branding, création web, packs créatifs et couverture d’événements.',media:'ICT.RTV Média : programmes, émissions, podcasts, actualité du campus, événements et musique.',news:'Actualités et annonces d’ICT.RTV.',events:'Événements ICT.RTV à venir et passés.',podcasts:'Podcasts et contenus vidéo d’ICT.RTV.',team:'Les personnes derrière ICT.RTV.',tv:'Les émissions d’ICT.RTV.',radio:'Les programmes d’ICT.RTV.',contact:'Contacter ICT.RTV.',quote:'Demandez un devis personnalisé pour la couverture de votre événement.',policy:'Comment ICT.RTV enquête, corrige et publie son actualité.'}};
const esc=(s:string)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const tr=(o:any,l:Lang):string=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const ld=(o:object)=>`<script type="application/ld+json">${JSON.stringify(o).replace(/</g,'\\u003c')}</script>`;
const OFFICIAL_SOCIAL:Record<string,string>={facebook:'https://www.facebook.com/ICT.RTVWeb',instagram:'https://www.instagram.com/ict.rtv/',youtube:'https://www.youtube.com/@ICT-RTV',tiktok:'https://www.tiktok.com/@ictrtv',x:'https://x.com/ICTRTV',threads:'https://www.threads.net/@ict.rtv',snapchat:'https://www.snapchat.com/add/ictrtv'};
function socialUrls(){const map={...OFFICIAL_SOCIAL};try{for(const r of db.prepare("SELECT key,value FROM settings WHERE key IN ('facebook','instagram','youtube','tiktok')").all() as any[]){if(r.value&&/^https?:\/\/\S+$/i.test(r.value))map[r.key]=r.value}}catch{}return Object.values(map)}
const ORG:Record<string,unknown>={'@type':'NewsMediaOrganization',name:'ICT.RTV',url:SITE,logo:{'@type':'ImageObject',url:SITE+'/brand/logo-avatar.png',width:800,height:800}};
const PUBLISHER:Record<string,unknown>={...ORG,sameAs:socialUrls()};
const PUBLISHER_REF={'@id':SITE+'/#organization'};
const logoImg=SITE+'/brand/logo-avatar.png';
const ytRe=/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
const ytOf=(u:unknown)=>{const s=String(u||'');return s.match(ytRe)?.[1]||(/^[A-Za-z0-9_-]{11}$/.test(s)?s:undefined)};
function videoLd(o:{name:string;description:string;thumbnailUrl:string;uploadDate?:string|null;url:string;inLanguage:Lang;yt?:string;mp4?:string}){
 const v:Record<string,unknown>={'@context':'https://schema.org','@type':'VideoObject',name:o.name,description:o.description,thumbnailUrl:[o.thumbnailUrl],
  uploadDate:doualaIso(o.uploadDate),inLanguage:o.inLanguage,publisher:PUBLISHER,url:o.url};
 if(o.yt)v.embedUrl=`https://www.youtube-nocookie.com/embed/${o.yt}`;
 if(o.mp4)v.contentUrl=SITE+o.mp4;
 return v
}
function crumbLd(items:{name:string;url:string}[]){return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((it,i)=>({'@type':'ListItem',position:i+1,name:it.name,item:it.url}))}}
type HeadOpts={lang:Lang;status?:number;title:string;desc:string;canonical?:string;img?:string;imgW?:number;imgH?:number;type?:string;article?:{published?:string;modified?:string;section?:string};hreflang?:{en?:string;fr?:string};jsonLd?:object[];headExtra?:string;noindex?:boolean};
function page(o:HeadOpts):{html:string;lang:Lang;status:number}{
 const lang=o.lang,status=o.status??200,title=o.title,desc=o.desc;
 if(status===404||o.noindex)return {lang,status,html:`<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex">`};
 const u=o.canonical||SITE+'/'+lang;
 const hrefl=o.hreflang?.en&&o.hreflang?.fr?`<link rel="alternate" hreflang="en" href="${esc(o.hreflang.en)}"><link rel="alternate" hreflang="fr" href="${esc(o.hreflang.fr)}"><link rel="alternate" hreflang="x-default" href="${esc(o.hreflang.fr)}">`:'';
 const img=o.img||logoImg;
 let html=`<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="max-image-preview:large, max-snippet:-1, max-video-preview:-1"><link rel="canonical" href="${esc(u)}">`+hrefl+
 `<link rel="alternate" type="application/rss+xml" title="ICT.RTV — ${lang==='fr'?'Français':'English'}" href="${esc(SITE+'/'+lang+'/rss.xml')}">`+
 `<meta property="og:type" content="${esc(o.type||'website')}"><meta property="og:site_name" content="ICT.RTV"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(u)}"><meta property="og:image" content="${esc(img)}">`+
 (o.imgW?`<meta property="og:image:width" content="${o.imgW}">`:'')+(o.imgH?`<meta property="og:image:height" content="${o.imgH}">`:'')+
 `<meta property="og:locale" content="${lang==='fr'?'fr_FR':'en_GB'}">`+
 (o.article&&(o.article.published||o.article.modified||o.article.section)?`${o.article.published?`<meta property="article:published_time" content="${esc(o.article.published)}">`:''}${o.article.modified?`<meta property="article:modified_time" content="${esc(o.article.modified)}">`:''}${o.article.section?`<meta property="article:section" content="${esc(o.article.section)}">`:''}`:'')+
 `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">`+
 (o.headExtra||'')+(o.jsonLd||[]).map(ld).join('');
 return {html,lang,status}}
function notFound(lang:Lang):{html:string;lang:Lang;status:number}{return {lang,status:404,html:`<title>${esc(lang==='fr'?'Page introuvable':'Page not found')} · ICT.RTV</title><meta name="description" content="${esc(lang==='fr'?'La page demandée n’existe pas ou a été déplacée.':'The requested page does not exist or has moved.')}"><meta name="robots" content="noindex">`}}
const abs=(u:string)=>u?SITE+u:'';
const NEWS_FIELDS=['title','body'],EVENT_FIELDS=['title','description'],SHOW_FIELDS=['name','description'];
const LCP_PRELOAD=(key:string)=>{if(key!=='home'&&key!=='production'&&key!=='media')return '';const slotId=key==='production'?'split.production':'split.media',r=db.prepare("SELECT m.path,m.thumb_path,m.kind FROM media_slots s JOIN media_assets m ON m.id=s.asset_id WHERE s.slot_id=?").get(slotId) as any;
 const path=r?.kind==='image'?r.path:(key==='production'?'/production/svc-audiovisual.webp':'/placeholders/split-media.jpg'),thumb=r?.kind==='image'&&r.thumb_path?r.thumb_path:null;
 return thumb?`<link rel="preload" as="image" href="${esc(thumb)}" media="(max-width: 700px)" fetchpriority="high"><link rel="preload" as="image" href="${esc(path)}" media="(min-width: 701px)" fetchpriority="high">`:`<link rel="preload" as="image" href="${esc(path)}" fetchpriority="high">`};
export function head(url:string):{html:string;lang:Lang;status:number}{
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
  const person:Record<string,unknown>={'@type':'Person',name:author.name,url:u,image:img};if(role)person.jobTitle=role;if(bio)person.description=bio;
  return page({lang,title:`${author.name} · ICT.RTV`,desc,canonical:u,img,type:'profile',hreflang:{fr,en},jsonLd:[person,crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].team,url:SITE+path('team',lang)},{name:author.name,url:u}])]})}
 const r=resolve(p.replace(/\/$/,'')||'/');if(!r)return notFound(p.startsWith('/en/')?'en':'fr');
 const {lang,key,rest}=r,other:Lang=lang==='en'?'fr':'en';
 if(key==='policy'){const text=policyFor(lang);if(!text)return notFound(lang);
  const u=SITE+path('policy',lang),frText=policyFor('fr'),enText=policyFor('en');
  const desc=text.replace(/\s+/g,' ').slice(0,180);
  return page({lang,title:`${NAV[lang].policy} · ICT.RTV`,desc,canonical:u,type:'website',hreflang:{fr:frText?SITE+path('policy','fr'):undefined,en:enText?SITE+path('policy','en'):undefined},jsonLd:[crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].policy,url:u}])]})}
 let title=`${NAV[lang][key]} · ICT.RTV`,desc=D[lang][key]||D[lang].home!,img=logoImg,imgW=0,imgH=0,type='website',article:HeadOpts['article']=undefined,customHreflang:HeadOpts['hreflang']=undefined;
 const jsonLd:object[]=[];let headExtra=LCP_PRELOAD(key);
 const baseFr=SITE+path(key,'fr')+(rest?'/'+rest:''),baseEn=SITE+path(key,'en')+(rest?'/'+rest:'');
 if(key==='home'){
  headExtra=`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':[{...PUBLISHER,'@id':SITE+'/#organization'},{'@type':'WebSite','@id':SITE+'/#website',name:'ICT.RTV',url:SITE,inLanguage:['fr','en'],publisher:PUBLISHER_REF}]}).replace(/</g,'\\u003c')}</script>`+headExtra;
  customHreflang={fr:SITE+'/fr',en:SITE+'/en'};
 } else if(key==='news'&&rest&&key==='news'){
  const a=db.prepare("SELECT i.data,i.date,i.updated_at,i.slug,m.id mid,m.path mp,m.thumb_path mt,m.credit mc FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='news' AND i.slug=? AND i.published=1").get(rest) as any;
  if(!a)return notFound(lang);
  const d=JSON.parse(a.data);title=`${tr(d.title,lang)} · ICT.RTV`;desc=(tr(d.excerpt,lang)||tr(d.body,lang)).replace(/\s+/g,' ').slice(0,200)||desc;type='article';
  if(a.mp&&!/\.mp4$/i.test(a.mp)){img=SITE+a.mp;const dim=mediaInfo(a.mid);if(dim){imgW=dim.w;imgH=dim.h}}
  const pub=doualaIso(a.date),mod=doualaIso(a.updated_at||a.date)||pub;
  article={published:pub,modified:mod,section:tr(d.category,lang)||undefined};
  const author=authorForItem(d),authorUrl=SITE+authorPath(lang,author.slug);
  const authorLd:{[k:string]:unknown}={['@type']:author.slug===DEFAULT_AUTHOR?'Organization':'Person',name:author.name,url:authorUrl};
  const cs=cleanSources(d.sources).sources;
  const imgObj:Record<string,unknown>={'@type':'ImageObject',url:img};if(imgW){imgObj.width=imgW;imgObj.height=imgH}
  const na:Record<string,unknown>={'@context':'https://schema.org','@type':'NewsArticle',mainEntityOfPage:{'@type':'WebPage','@id':SITE+path('news',lang)+'/'+rest},headline:tr(d.title,lang),description:desc,image:[imgObj],datePublished:pub,dateModified:mod,author:authorLd,publisher:PUBLISHER,inLanguage:lang,articleSection:tr(d.category,lang)||undefined,url:SITE+path('news',lang)+'/'+rest};
  if(cs.length)na.citation=cs.map(s=>{const c:Record<string,unknown>={'@type':'CreativeWork',name:s.title||s.name};if(s.name)c.author={'@type':'Organization',name:s.name};if(s.url)c.url=s.url;if(s.date)c.datePublished=s.date;return c});
  jsonLd.push(na,crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].news,url:SITE+path('news',lang)},{name:tr(d.title,lang),url:SITE+path('news',lang)+'/'+rest}]));
  const hasFr=hasTranslation(d,NEWS_FIELDS,'fr'),hasEn=hasTranslation(d,NEWS_FIELDS,'en');customHreflang=hasFr&&hasEn?{fr:baseFr,en:baseEn}:undefined;
 }
 if(key==='events'&&rest){
  const e=db.prepare("SELECT i.data,i.date,i.updated_at,m.id mid,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='events' AND i.slug=? AND i.published=1").get(rest) as any;
  if(!e)return notFound(lang);
  const d=JSON.parse(e.data);title=`${tr(d.title,lang)} · ICT.RTV`;desc=tr(d.description,lang).replace(/\s+/g,' ').slice(0,200)||desc;if(e.mp&&!/\.mp4$/i.test(e.mp)){img=SITE+e.mp;const dim=mediaInfo(e.mid);if(dim){imgW=dim.w;imgH=dim.h}}
  jsonLd.push({'@context':'https://schema.org','@type':'Event',name:tr(d.title,lang),startDate:doualaIso(e.date),location:d.location?{'@type':'Place',name:d.location}:undefined,image:img,inLanguage:lang,description:desc,url:SITE+path('events',lang)+'/'+rest});
  if(e.mp&&/\.mp4$/i.test(e.mp))jsonLd.push(videoLd({name:tr(d.title,lang),description:desc,thumbnailUrl:e.mt?SITE+e.mt:img,uploadDate:e.date,url:SITE+path('events',lang)+'/'+rest,inLanguage:lang,mp4:e.mp}));
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].events,url:SITE+path('events',lang)},{name:tr(d.title,lang),url:SITE+path('events',lang)+'/'+rest}]));
  const hasFr=hasTranslation(d,EVENT_FIELDS,'fr'),hasEn=hasTranslation(d,EVENT_FIELDS,'en');customHreflang=hasFr&&hasEn?{fr:baseFr,en:baseEn}:undefined;
 }
 if(key==='production'&&rest){
  const s=buildProdContent(prodOverridesFrom(db)).services.find(x=>x.id===rest);if(!s)return notFound(lang);
  title=`${pick(s.title,lang)} · ICT.RTV`;desc=pick(s.desc,lang).replace(/\s+/g,' ').slice(0,200)||desc;
  jsonLd.push({'@context':'https://schema.org','@type':'Service',name:pick(s.title,lang),description:desc,serviceType:pick(s.title,lang),provider:{'@type':'Organization',name:'ICT.RTV',url:SITE},areaServed:'CM',inLanguage:lang,url:SITE+path('production',lang)+'/'+rest});
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].production,url:SITE+path('production',lang)},{name:pick(s.title,lang),url:SITE+path('production',lang)+'/'+rest}]));
  customHreflang={fr:baseFr,en:baseEn};
 }
 if(key==='tv'&&rest){
  const e=db.prepare("SELECT i.data,i.date,i.updated_at,m.id mid,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='shows' AND i.slug=? AND i.published=1").get(rest) as any;
  if(!e)return notFound(lang);
  const d=JSON.parse(e.data);title=`${tr(d.name,lang)} · ICT.RTV`;desc=tr(d.description,lang).replace(/\s+/g,' ').slice(0,200)||desc;if(e.mp&&!/\.mp4$/i.test(e.mp)){img=SITE+e.mp;const dim=mediaInfo(e.mid);if(dim){imgW=dim.w;imgH=dim.h}}
  jsonLd.push({'@context':'https://schema.org','@type':'TVSeries',name:tr(d.name,lang),description:desc,image:img,creator:{'@type':'Organization',name:'ICT.RTV'},inLanguage:lang,url:SITE+path('tv',lang)+'/'+rest});
  const vid=ytOf(d.video_url),mp4v=e.mp&&/\.mp4$/i.test(e.mp)?e.mp:null;
  if(vid||mp4v){const hasImg=e.mp&&!/\.mp4$/i.test(e.mp),thumb=hasImg?SITE+(e.mt||e.mp):vid?`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`:img;
   jsonLd.push(videoLd({name:tr(d.name,lang),description:desc,thumbnailUrl:thumb,uploadDate:e.date,url:SITE+path('tv',lang)+'/'+rest,inLanguage:lang,yt:vid,mp4:mp4v||undefined}))}
  jsonLd.push(crumbLd([{name:NAV[lang].home,url:SITE+path('home',lang)},{name:NAV[lang].tv,url:SITE+path('tv',lang)},{name:tr(d.name,lang),url:SITE+path('tv',lang)+'/'+rest}]));
  const hasFr=hasTranslation(d,SHOW_FIELDS,'fr'),hasEn=hasTranslation(d,SHOW_FIELDS,'en');customHreflang=hasFr&&hasEn?{fr:baseFr,en:baseEn}:undefined;
 }
 if(key==='podcasts'&&!rest){
  const rows=db.prepare("SELECT i.data,i.date,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='podcasts' AND i.published=1 ORDER BY i.date DESC,i.id DESC").all() as any[];
  const vids=rows.map(r=>{const d=JSON.parse(r.data),vid=ytOf(d.video_url),mp4v=r.mp&&/\.mp4$/i.test(r.mp)?r.mp:null;if(!vid&&!mp4v)return null;
   const hasImg=r.mp&&!/\.mp4$/i.test(r.mp),thumb=hasImg?SITE+(r.mt||r.mp):vid?`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`:img;
   return videoLd({name:tr(d.title,lang),description:tr(d.description,lang).replace(/\s+/g,' ').slice(0,300),thumbnailUrl:thumb,uploadDate:r.date,url:SITE+path('podcasts',lang),inLanguage:lang,yt:vid,mp4:mp4v||undefined})}).filter(Boolean);
  if(vids.length)jsonLd.push(...vids as object[]);
 }
 if(!customHreflang)customHreflang={fr:baseFr,en:baseEn};
 const canonical=SITE+path(key,lang)+(rest?'/'+rest:'');
 return page({lang,title,desc,canonical,img,imgW:imgW||undefined,imgH:imgH||undefined,type,article,hreflang:customHreflang,jsonLd,headExtra});
}
/* ---- Sitemaps and RSS (step 4) ---- */
export function sitemap():string{const urls:string[]=[];
 for(const l of LANGS)for(const k of PAGES){if(k==='policy'&&!policyFor(l))continue;urls.push(SITE+path(k,l))}
 for(const l of LANGS)for(const s of P_SERVICES)urls.push(`${SITE}${path('production',l)}/${s.id}`);
 for(const r of db.prepare("SELECT slug FROM items WHERE type='news' AND published=1").all() as {slug:string}[])for(const l of LANGS)urls.push(`${SITE}${path('news',l)}/${r.slug}`);
 for(const t of [['events','events'],['shows','tv']] as const)for(const r of db.prepare("SELECT slug FROM items WHERE type=? AND published=1").all(t[0]) as {slug:string}[])for(const l of LANGS)urls.push(`${SITE}${path(t[1],l)}/${r.slug}`);
 return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${esc(u)}</loc></url>`).join('')}</urlset>`}
