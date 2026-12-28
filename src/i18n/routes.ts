export type Lang='en'|'fr';export const LANGS:Lang[]=['en','fr'];
export const PAGES=['home','about','radio','tv','news','events','podcasts','music','team','services','production','media','contact','quote','policy'] as const;
export type PageKey=typeof PAGES[number];
/* One key, one slug per language: language switch maps the same key, never falls back to home. */
export const SLUGS:Record<PageKey,Record<Lang,string>>={
home:{en:'',fr:''},about:{en:'about',fr:'a-propos'},radio:{en:'radio',fr:'radio'},
tv:{en:'tv-shows',fr:'tv-emissions'},news:{en:'news',fr:'actualites'},events:{en:'events',fr:'evenements'},
podcasts:{en:'podcasts',fr:'podcasts'},music:{en:'music',fr:'musique'},team:{en:'team',fr:'equipe'},
services:{en:'media-services',fr:'services-medias'},production:{en:'production',fr:'production'},media:{en:'media',fr:'media'},contact:{en:'contact',fr:'contact'},quote:{en:'quote-request',fr:'demande-de-devis'},policy:{en:'editorial-policy',fr:'politique-editoriale'}};
export const path=(k:PageKey,l:Lang)=>`/${l}${SLUGS[k][l]?'/'+SLUGS[k][l]:''}`;
export const authorPath=(l:Lang,slug:string)=>`/${l}/${l==='fr'?'auteurs':'authors'}/${encodeURIComponent(slug)}`;
export function resolve(pathname:string):{lang:Lang;key:PageKey;rest:string}|null{
const [,l,s='',...r]=pathname.split('/');if(l!=='en'&&l!=='fr')return null;
const key=PAGES.find(k=>SLUGS[k][l]===s);return key?{lang:l,key,rest:r.join('/')}:null}
