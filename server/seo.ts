import {existsSync} from 'node:fs';import {resolve as rp} from 'node:path';
import {resolve,path,PAGES,LANGS,Lang,PageKey} from '../src/i18n/routes';import {NAV} from '../src/i18n/messages';import {db} from './db';import {P_SERVICES,pick} from '../src/data/production';import {buildProdContent,prodOverridesFrom} from '../src/data/prodContent';
export const SITE=(process.env.SITE_URL||'http://localhost:3001').replace(/\/$/,'');
export const hasDist=existsSync(rp('dist','index.html'));
/* Descriptions use only facts supplied by the owner (brand guidelines, price list). FR = draft to review. */
const D:Record<Lang,Partial<Record<PageKey,string>>>={
en:{home:'ICT.RTV is the student web media of ICT University: the news that matters to young Cameroonians, in French and English.',about:'ICT.RTV is the student web media of ICT University, made by Gen Z for young Cameroonians.',
services:'Photo, video and live-streaming packages for weddings, birthdays, meetings, conferences and concerts. Starting prices in FCFA.',production:'ICT.RTV Creatives: a creative production & communication studio — audiovisual production, digital communication, graphic design and branding, web design, creative packages and event coverage.',media:'ICT.RTV Media: programmes, shows, podcasts, campus news, events and music.',news:'News and announcements from ICT.RTV.',events:'Upcoming and past ICT.RTV events.',podcasts:'ICT.RTV podcasts and video content.',team:'The people behind ICT.RTV.',tv:'ICT.RTV shows.',radio:'ICT.RTV programmes.',contact:'Contact ICT.RTV.',quote:'Request a personalised quotation for your event coverage.'},
fr:{home:'ICT.RTV est le web média étudiant d’ICT University : l’actualité qui compte pour les jeunes Camerounais, en français et en anglais.',about:'ICT.RTV est le web média étudiant d’ICT University, fait par la Gen Z pour les jeunes Camerounais.',
services:'Forfaits photo, vidéo et diffusion en direct pour mariages, anniversaires, réunions, conférences et concerts. Prix de départ en FCFA.',production:'ICT.RTV Créatifs : studio de production créative & de communication — production audiovisuelle, communication digitale, design graphique et branding, création web, packs créatifs et couverture d’événements.',media:'ICT.RTV Média : programmes, émissions, podcasts, actualité du campus, événements et musique.',news:'Actualités et annonces d’ICT.RTV.',events:'Événements ICT.RTV à venir et passés.',podcasts:'Podcasts et contenus vidéo d’ICT.RTV.',team:'Les personnes derrière ICT.RTV.',tv:'Les émissions d’ICT.RTV.',radio:'Les programmes d’ICT.RTV.',contact:'Contacter ICT.RTV.',quote:'Demandez un devis personnalisé pour la couverture de votre événement.'}};
const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const tr=(o:any,l:Lang):string=>typeof o==='string'?o:(o?.[l]||o?.[l==='en'?'fr':'en']||'');
const ld=(o:object)=>`<script type="application/ld+json">${JSON.stringify(o).replace(/</g,'\\u003c')}</script>`;
/* VideoObject (Lot 2): shows with a YouTube trailer or MP4, video podcasts and event films get structured data. */
const ytRe=/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
const ytOf=(u:unknown)=>{const s=String(u||'');return s.match(ytRe)?.[1]||(/^[A-Za-z0-9_-]{11}$/.test(s)?s:undefined)};
const PUBLISHER={'@type':'Organization',name:'ICT.RTV',logo:{'@type':'ImageObject',url:SITE+'/brand/logo-avatar.png'}};
function videoLd(o:{name:string;description:string;thumbnailUrl:string;uploadDate?:string|null;url:string;inLanguage:Lang;yt?:string;mp4?:string}){
 const v:Record<string,unknown>={'@context':'https://schema.org','@type':'VideoObject',name:o.name,description:o.description,thumbnailUrl:[o.thumbnailUrl],
  uploadDate:o.uploadDate||undefined,inLanguage:o.inLanguage,publisher:PUBLISHER,url:o.url};
 if(o.yt)v.embedUrl=`https://www.youtube-nocookie.com/embed/${o.yt}`;
 if(o.mp4)v.contentUrl=SITE+o.mp4;
 return v;
}
export function head(url:string):{html:string;lang:Lang;status:number}{
const p=url.split('?')[0];
if(p.startsWith('/admin'))return {lang:'fr',status:200,html:'<title>Administration · ICT.RTV</title><meta name="robots" content="noindex,nofollow">'};
const r=resolve(p.replace(/\/$/,'')||'/');if(!r)return {lang:'en',status:404,html:'<title>ICT.RTV</title><meta name="robots" content="noindex">'};
const {lang,key,rest}=r,other:Lang=lang==='en'?'fr':'en',suffix=rest?'/'+rest:'';
let title=`${NAV[lang][key]} · ICT.RTV`,desc=D[lang][key]||D[lang].home!,img=SITE+'/brand/logo-avatar.png',type='website',status=200,extra='';
if(key==='home')extra=ld({'@context':'https://schema.org','@type':'Organization',name:'ICT.RTV',url:SITE+'/en',logo:SITE+'/brand/logo-avatar.png'});
if(key==='news'&&rest){const a=db.prepare("SELECT i.data,i.date,m.path mp FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='news' AND i.slug=? AND i.published=1").get(rest) as any;
 if(!a)return {lang,status:404,html:'<title>ICT.RTV</title><meta name="robots" content="noindex">'};
 const d=JSON.parse(a.data);title=`${tr(d.title,lang)} · ICT.RTV`;desc=(tr(d.excerpt,lang)||tr(d.body,lang)).replace(/\s+/g,' ').slice(0,200)||desc;type='article';
 if(a.mp&&!/\.mp4$/.test(a.mp))img=SITE+a.mp;
 extra=ld({'@context':'https://schema.org','@type':'NewsArticle',headline:tr(d.title,lang),datePublished:a.date||undefined,image:img,inLanguage:lang})}
if(key==='events'&&rest){const e=db.prepare("SELECT i.data,i.date,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='events' AND i.slug=? AND i.published=1").get(rest) as any;
 if(!e)return {lang,status:404,html:'<title>ICT.RTV</title><meta name="robots" content="noindex">'};
 const d=JSON.parse(e.data);title=`${tr(d.title,lang)} · ICT.RTV`;desc=tr(d.description,lang).replace(/\s+/g,' ').slice(0,200)||desc;if(e.mp&&!/\.mp4$/.test(e.mp))img=SITE+e.mp;
 extra=ld({'@context':'https://schema.org','@type':'Event',name:tr(d.title,lang),startDate:e.date||undefined,location:d.location?{'@type':'Place',name:d.location}:undefined,image:img,inLanguage:lang});
 if(e.mp&&/\.mp4$/i.test(e.mp))extra+=ld(videoLd({name:tr(d.title,lang),description:desc,thumbnailUrl:e.mt?SITE+e.mt:img,uploadDate:e.date,url:SITE+path('events',lang)+'/'+rest,inLanguage:lang,mp4:e.mp}))}
if(key==='production'&&rest){const s=buildProdContent(prodOverridesFrom(db)).services.find(x=>x.id===rest);
 if(!s)return {lang,status:404,html:'<title>ICT.RTV</title><meta name="robots" content="noindex">'};
 title=`${pick(s.title,lang)} · ICT.RTV`;desc=pick(s.desc,lang).replace(/\s+/g,' ').slice(0,200)||desc;
 extra=ld({'@context':'https://schema.org','@type':'Service',name:pick(s.title,lang),description:desc,serviceType:pick(s.title,lang),provider:{'@type':'Organization',name:'ICT.RTV',url:SITE},areaServed:'CM',inLanguage:lang})}
/* LCP preload for the big hero pages (home split, Creatives, Media): the same photo the page renders,
   with its light 800 px thumb on phones (<=700 px) and the original on larger screens. */
if(!rest&&(key==='home'||key==='production'||key==='media')){
 const slotId=key==='production'?'split.production':'split.media',r=db.prepare("SELECT m.path,m.thumb_path,m.kind FROM media_slots s JOIN media_assets m ON m.id=s.asset_id WHERE s.slot_id=?").get(slotId) as any;
 const path=r?.kind==='image'?r.path:(key==='production'?'/production/svc-audiovisual.webp':'/placeholders/split-media.jpg');
 const thumb=r?.kind==='image'&&r.thumb_path?r.thumb_path:null;
 extra=(thumb?`<link rel="preload" as="image" href="${esc(thumb)}" media="(max-width: 700px)" fetchpriority="high"><link rel="preload" as="image" href="${esc(path)}" media="(min-width: 701px)" fetchpriority="high">`:`<link rel="preload" as="image" href="${esc(path)}" fetchpriority="high">`)+extra;
}
if(key==='tv'&&rest){const e=db.prepare("SELECT i.data,i.date,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='shows' AND i.slug=? AND i.published=1").get(rest) as any;
 if(!e)return {lang,status:404,html:'<title>ICT.RTV</title><meta name="robots" content="noindex">'};
 const d=JSON.parse(e.data);title=`${tr(d.name,lang)} · ICT.RTV`;desc=tr(d.description,lang).replace(/\s+/g,' ').slice(0,200)||desc;if(e.mp&&!/\.mp4$/.test(e.mp))img=SITE+e.mp;
 extra=ld({'@context':'https://schema.org','@type':'TVSeries',name:tr(d.name,lang),description:desc,image:img,creator:{'@type':'Organization',name:'ICT.RTV'},inLanguage:lang});
 const vid=ytOf(d.video_url),mp4v=e.mp&&/\.mp4$/i.test(e.mp)?e.mp:null;
 if(vid||mp4v){const hasImg=e.mp&&!/\.mp4$/i.test(e.mp);const thumb=hasImg?SITE+(e.mt||e.mp):vid?`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`:img;
  extra+=ld(videoLd({name:tr(d.name,lang),description:desc,thumbnailUrl:thumb,uploadDate:e.date,url:SITE+path('tv',lang)+'/'+rest,inLanguage:lang,yt:vid,mp4:mp4v||undefined}))}}
if(key==='podcasts'&&!rest){const rows=db.prepare("SELECT i.data,i.date,m.path mp,m.thumb_path mt FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='podcasts' AND i.published=1 ORDER BY i.date DESC,i.id DESC").all() as any[];
 const vids=rows.map(r=>{const d=JSON.parse(r.data),vid=ytOf(d.video_url),mp4v=r.mp&&/\.mp4$/i.test(r.mp)?r.mp:null;if(!vid&&!mp4v)return null;
  const hasImg=r.mp&&!/\.mp4$/i.test(r.mp),thumb=hasImg?SITE+(r.mt||r.mp):vid?`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`:img;
  return videoLd({name:tr(d.title,lang),description:tr(d.description,lang).replace(/\s+/g,' ').slice(0,300),thumbnailUrl:thumb,uploadDate:r.date,url:SITE+path('podcasts',lang),inLanguage:lang,yt:vid,mp4:mp4v||undefined})}).filter(Boolean);
 if(vids.length)extra+=ld(vids.length===1?vids[0]:vids)}
const u=SITE+path(key,lang)+suffix,alt=SITE+path(key,other)+suffix,en=lang==='en'?u:alt,fr=lang==='fr'?u:alt;
const html=`<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(u)}">`+
`<link rel="alternate" hreflang="en" href="${esc(en)}"><link rel="alternate" hreflang="fr" href="${esc(fr)}"><link rel="alternate" hreflang="x-default" href="${esc(en)}">`+
`<meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(u)}"><meta property="og:image" content="${esc(img)}"><meta property="og:locale" content="${lang==='fr'?'fr_FR':'en_GB'}"><meta name="twitter:card" content="summary_large_image">`+extra;
return {lang,status,html}}
export function sitemap():string{const urls:string[]=[];
for(const l of LANGS)for(const k of PAGES)urls.push(SITE+path(k,l));
for(const l of LANGS)for(const s of P_SERVICES)urls.push(`${SITE}${path('production',l)}/${s.id}`);
for(const r of db.prepare("SELECT slug FROM items WHERE type='news' AND published=1").all() as {slug:string}[])for(const l of LANGS)urls.push(`${SITE}${path('news',l)}/${r.slug}`);
for(const t of [['events','events'],['shows','tv']] as const)for(const r of db.prepare("SELECT slug FROM items WHERE type=? AND published=1").all(t[0]) as {slug:string}[])for(const l of LANGS)urls.push(`${SITE}${path(t[1],l)}/${r.slug}`);
return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${esc(u)}</loc></url>`).join('')}</urlset>`}
