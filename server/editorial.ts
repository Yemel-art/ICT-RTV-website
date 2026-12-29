/* Editorial helpers shared by the API, the SSR renderer and seo.ts:
   authors (stored as team items), sources, Douala (+01:00) dates, translations and the editorial policy draft. */
import {db} from './db';import {fileDim} from './img';import {resolve as rp,join} from 'node:path';

export const DEFAULT_AUTHOR='redaction-ictrtv';
export type AuthorMedia={id?:number;path:string;thumb?:string|null;credit?:string};
export type Author={slug:string;name:string;role:{fr:string;en:string};bio:{fr:string;en:string};media:AuthorMedia|null};
const b=(o:any):{fr:string;en:string}=>({fr:String(o?.fr||''),en:String(o?.en||'')});

const SEL_TEAM="SELECT i.*,m.path mpath,m.thumb_path mthumb,m.credit mcredit FROM items i LEFT JOIN media_assets m ON m.id=i.media_id WHERE i.type='team'";
function authorFromRow(r:any):Author{let d:any={};try{d=JSON.parse(r.data)}catch{}
 return {slug:r.slug,name:String(d.name||r.slug),role:b(d.role),bio:b(d.bio),media:r.mpath?{id:r.media_id,path:r.mpath,thumb:r.mthumb||null,credit:r.mcredit||''}:null}}
export function getAuthor(slug:string|null|undefined):Author|null{
 const s=String(slug||'').trim()||DEFAULT_AUTHOR;
 const r=db.prepare(SEL_TEAM+' AND i.slug=?').get(s) as any;
 if(r)return authorFromRow(r);
 if(s===DEFAULT_AUTHOR)return {slug:DEFAULT_AUTHOR,name:'Rédaction ICT.RTV',role:{fr:'',en:''},bio:{fr:'',en:''},media:null};
 return null}
export function authorsList():Author[]{
 const rows=db.prepare(SEL_TEAM+" ORDER BY (i.slug='"+DEFAULT_AUTHOR+"') DESC, CASE WHEN i.published=1 THEN 0 ELSE 1 END, i.id ASC").all() as any[];
 return rows.map(authorFromRow)}
export function authorForItem(data:any):Author{return getAuthor(data?.author)||getAuthor(DEFAULT_AUTHOR)!}
/** Author pages exist only for people with at least one published news item. */
export function authorHasArticles(slug:string):boolean{
 const r=db.prepare("SELECT 1 FROM items WHERE type='news' AND live_at IS NOT NULL AND (json_extract(live_data,'$.author')=? OR (json_extract(live_data,'$.author') IS NULL AND ?=?)) LIMIT 1").get(slug,slug,DEFAULT_AUTHOR);
 return !!r}
/* Public author article list: published snapshot only (live_*), never a draft revision. */
export function authorArticles(slug:string):any[]{
 return db.prepare("SELECT i.*,i.live_data data,i.live_date date,i.live_media_id media_id,m.path mpath,m.thumb_path mthumb,m.credit mcredit FROM items i LEFT JOIN media_assets m ON m.id=i.live_media_id WHERE i.type='news' AND i.live_at IS NOT NULL AND (json_extract(i.live_data,'$.author')=? OR (json_extract(i.live_data,'$.author') IS NULL AND ?=?)) ORDER BY i.live_date DESC,i.id DESC").all(slug,slug,DEFAULT_AUTHOR)}

/* Sources: nom, titre, URL (facultative), date. At least one with a name or title. */
export type Source={name:string;title:string;url:string;date:string};
export function cleanSources(raw:any):{ok:boolean;sources:Source[]}{
 const a=Array.isArray(raw)?raw:[];const out:Source[]=[];let ok=true;
 for(const x of a){if(!x||typeof x!=='object'){ok=false;continue}
  const s:Source={name:String(x.name??'').trim().slice(0,160),title:String(x.title??'').trim().slice(0,300),url:String(x.url??'').trim().slice(0,500),date:String(x.date??'').trim().slice(0,60)};
  if(!s.name&&!s.title&&!s.url&&!s.date)continue;
  if(!s.name&&!s.title){ok=false;continue}
  if(s.url&&!/^https?:\/\/\S+$/i.test(s.url)){ok=false;continue}
  out.push(s)}
 return {ok,sources:out}}
export const hasSources=(data:any)=>cleanSources(data?.sources).sources.length>0;

/* Reading time: plain-text word count of the article body in that language (fallback to the other language), 200 words/min. */
const plainText=(s:string)=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/\s+/g,' ').trim();
export function bodyWordCount(data:any,lang:'fr'|'en'='fr'):number{
 const raw=typeof data?.body==='string'?data.body:(data?.body?.[lang]||data?.body?.[lang==='en'?'fr':'en']||'');
 const t=plainText(raw);return t?t.split(' ').length:0;
}
export function readingMinutes(data:any,lang:'fr'|'en'='fr'):number{return Math.max(1,Math.ceil(bodyWordCount(data,lang)/200))}
/* Tags: up to 12 short keywords, trimmed, unique. Accepts an array or a comma-separated string. */
export function cleanTags(raw:any):string[]{
 const arr=Array.isArray(raw)?raw:typeof raw==='string'?raw.split(','):[];
 const out:string[]=[];
 for(const x of arr){const s=String(x??'').replace(/\s+/g,' ').trim().slice(0,40);if(s&&!out.some(o=>o.toLowerCase()===s.toLowerCase()))out.push(s);if(out.length>=12)break}
 return out;
}

/* Date in Africa/Douala (+01:00, no DST): used by JSON-LD, news sitemap and RSS. */
export function doualaIso(d:string|null|undefined):string|undefined{
 if(!d)return undefined;const s=String(d).trim();
 const t=/^\d{4}-\d{2}-\d{2}$/.test(s)?Date.parse(s+'T00:00:00+01:00'):Date.parse(s);
 if(Number.isNaN(t))return undefined;
 const x=new Date(t+3600_000),p=(n:number)=>String(n).padStart(2,'0');
 return `${x.getUTCFullYear()}-${p(x.getUTCMonth()+1)}-${p(x.getUTCDate())}T${p(x.getUTCHours())}:${p(x.getUTCMinutes())}:${p(x.getUTCSeconds())}+01:00`}

/* Real translation check: both the title/name and the text must exist in that language. */
const nonEmpty=(v:any)=>typeof v==='string'&&v.trim().length>0;
export function hasTranslation(data:any,fields:string[],lang:'fr'|'en'):boolean{
 if(!data)return false;return fields.every(f=>nonEmpty(typeof data[f]==='string'?data[f]:data[f]?.[lang]))}

/* Editorial policy: stored as JSON in settings; hidden until both a text and the publish flag are present. */
export type Policy={fr:string;en:string;published:boolean};
export function readPolicy():Policy{
 try{const r=db.prepare("SELECT value FROM settings WHERE key='editorial_policy'").get() as any;
  const o=r?.value?JSON.parse(r.value):{};return {fr:String(o.fr||''),en:String(o.en||''),published:!!o.published}}catch{return {fr:'',en:'',published:false}}}
export function policyFor(lang:'fr'|'en'):string|null{const p=readPolicy();const t=p.published?p[lang].trim():'';return t||null}

/* Image checks for new news pictures. */
const UP=rp(process.env.UPLOAD_DIR||'uploads');
export const NEWS_MIN_W=1200,NEWS_MIN_H=675;
export function mediaInfo(id:number|null|undefined):{path:string;w:number;h:number;kind:string}|null{
 if(!id)return null;const r=db.prepare('SELECT kind,path FROM media_assets WHERE id=?').get(Number(id)) as any;if(!r)return null;
 const dim=r.path?.startsWith('/uploads/')?fileDim(join(UP,r.path.slice(9))):null;
 return {path:r.path,kind:r.kind,w:dim?.w||0,h:dim?.h||0}}
export function newsImageIssue(mediaId:number|null|undefined):string|null{
 const m=mediaInfo(mediaId);if(!m)return 'image';if(m.kind!=='image')return 'image';
 if(m.w<NEWS_MIN_W||m.h<NEWS_MIN_H)return 'image_size';
 const r=m.w/m.h,ar=16/9;if(Math.abs(r-ar)>ar*0.02)return 'image_ratio';
 return null}
