/* ICT.RTV — assainissement HTML partagé serveur / client / SSR (lot 5).
   Liste blanche stricte : p, h2, h3, blockquote, ul, ol, li, strong, em, u, b, i, a, figure, img, figcaption,
   hr, br. Pas de tableaux, barré, justification, styles en ligne, classes arbitraires, scripts, iframes, SVG,
   images externes ni javascript:/data:. Utilisé à l'enregistrement (serveur), à la publication, au rendu SSR et
   dans l'aperçu de l'éditeur ; côté client aussi pour nettoyer le collage Word/web. */
export type Lang2='fr'|'en';
const ALLOWED=new Set(['p','h2','h3','blockquote','ul','ol','li','strong','em','u','b','i','a','figure','img','figcaption','hr','br']);
const VOID=new Set(['img','hr','br']);
const ALIGN=new Set(['align-left','align-center']);
const escapeText=(s:string)=>s.replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const escapeAttr=(s:string)=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const decodeAttr=(s:string)=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');

export function safeUrl(raw:string):string|null{
 let u=String(raw||'').trim().replace(/[\u0000-\u001f\u007f]/g,'');
 if(!u)return null;
 const low=u.toLowerCase();
 if(low.startsWith('javascript:')||low.startsWith('data:')||low.startsWith('vbscript:'))return null;
 if(/^https?:\/\/[^\s]+$/i.test(u)||/^mailto:[^\s]+$/i.test(u)||/^tel:[+\d\s().-]{3,}$/i.test(u))return u;
 if(u.startsWith('/')&&!u.startsWith('//')&&!/\s/.test(u))return u;
 if(u.startsWith('#')&&!/\s/.test(u))return u;
 return null;
}
function parseAttrs(raw:string):Record<string,string>{
 const out:Record<string,string>={};const re=/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;let m:RegExpExecArray|null;
 while((m=re.exec(raw))){out[m[1].toLowerCase()]=decodeAttr(m[2]??m[3]??m[4]??'')}
 return out;
}
function cleanTag(tag:string,attrs:Record<string,string>,selfClose:boolean):string|null{
 const cls=(attrs.class||'').split(/\s+/).filter(c=>ALIGN.has(c));
 const clsAttr=cls.length?` class="${cls[0]}"`:'';
 if(tag==='a'){
  const href=safeUrl(attrs.href||'');if(!href)return null;
  const extern=/^https?:\/\//i.test(href),target=attrs.target==='_blank'&&extern?' target="_blank"':'';
  return `<a href="${escapeAttr(href)}"${target}${extern?' rel="noopener noreferrer"':''}>`;
 }
 if(tag==='img'){
  const src=String(attrs.src||'').trim();
  if(!/^\/uploads\/[A-Za-z0-9._-]+$/.test(src))return null;
  const alt=escapeAttr(String(attrs.alt||'').slice(0,300)),mid=/^\d+$/.test(attrs['data-media-id']||'')?` data-media-id="${attrs['data-media-id']}"`:'';
  return `<img src="${escapeAttr(src)}" alt="${alt}"${mid}>`;
 }
 if(tag==='figure'){
  const mid=/^\d+$/.test(attrs['data-media-id']||'')?` data-media-id="${attrs['data-media-id']}"`:'';
  return `<figure${mid}${clsAttr}>`;
 }
 if(tag==='figcaption'||tag==='p'||tag==='h2'||tag==='h3'||tag==='blockquote')return `<${tag}${clsAttr}>`;
 if(tag==='hr'||tag==='br')return `<${tag}>`;
 return `<${tag}>`;
}
export function sanitizeHtml(input:unknown):string{
 let html=String(input??'');
 if(!html)return '';
 /* Blocks whose whole content is dropped (scripts, styles, embeds, SVG, tables…). */
 html=html.replace(/<!--[\s\S]*?-->/g,'')
  .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript|textarea|select|form|video|audio)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
  .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript|textarea|select|form|video|audio)\b[^>]*\/?>/gi,'');
 const out:string[]=[];const stack:string[]=[];
 const tagRe=/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;let last=0,m:RegExpExecArray|null;
 const pushText=(t:string)=>{if(t)out.push(escapeText(t.replace(/\u0000/g,'')))};
 while((m=tagRe.exec(html))){
  pushText(html.slice(last,m.index));last=tagRe.lastIndex;
  const closing=!!m[1],tag=m[2].toLowerCase(),attrRaw=m[3]||'',selfClose=/\/\s*$/.test(attrRaw)||VOID.has(tag);
  if(!ALLOWED.has(tag))continue;
  if(closing){
   if(VOID.has(tag))continue;
   // close up to the matching open tag if present; ignore otherwise
   const idx=stack.lastIndexOf(tag);if(idx<0)continue;
   while(stack.length>idx){const t=stack.pop()!;out.push(`</${t}>`)}
   continue;
  }
  const attrs=parseAttrs(attrRaw.replace(/\/\s*$/,''));
  const open=cleanTag(tag,attrs,selfClose);if(!open)continue;
  out.push(open);
  if(!selfClose)stack.push(tag);
 }
 pushText(html.slice(last));
 while(stack.length){out.push(`</${stack.pop()}>`)}
 return out.join('');
}
export const escapePlain=(s:unknown)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function plainTextToHtml(text:unknown):string{
 const s=String(text??'').replace(/\r\n?/g,'\n');if(!s.trim())return '';
 return s.split(/\n{2,}/).map(p=>`<p>${escapePlain(p).replace(/\n/g,'<br>')}</p>`).join('');
}
const pickLang=(v:any,lang:Lang2):string=>typeof v==='string'?v:String(v?.[lang]??v?.[lang==='en'?'fr':'en']??'');
export function bodyFormatOf(data:any,lang:Lang2):'html'|'text'{
 const f=data?.body_format?.[lang];if(f==='html'||f==='text')return f;
 const raw=pickLang(data?.body,lang);return /<[a-zA-Z!/][\s\S]*>/.test(raw)?'html':'text';
}
export function articleBodyHtml(data:any,lang:Lang2):string{
 const raw=pickLang(data?.body,lang);
 if(!raw)return '';
 return bodyFormatOf(data,lang)==='html'?sanitizeHtml(raw):plainTextToHtml(raw);
}
/* Normalise le corps d'une actualité avant enregistrement/publication : HTML assaini + indicateur de format par langue. */
export function sanitizeNewsBodies(d:any):void{
 if(!d||typeof d!=='object')return;
 const bf=d.body_format&&typeof d.body_format==='object'?d.body_format:{};
 for(const l of ['fr','en'] as const){
  const raw=d.body?.[l];
  if(typeof raw!=='string')continue;
  const fmt=bf[l];
  if(fmt==='html'||(!fmt&&/<[a-zA-Z!/][\s\S]*>/.test(raw))){d.body[l]=sanitizeHtml(raw);bf[l]='html'}
  else bf[l]='text';
 }
 d.body_format={...bf};
}
/* Nettoie un collage Word/web avant insertion dans l'éditeur. */
export const cleanPastedHtml=(html:string):string=>sanitizeHtml(html);
