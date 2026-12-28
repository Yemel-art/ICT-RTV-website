import L from './L';import type {Lang,PageKey} from '../i18n/routes';import {path} from '../i18n/routes';import {NAV} from '../i18n/messages';
export type Crumb={name:string;to?:string};
export const crumbLabel=(lang:Lang)=>lang==='fr'?'Fil d’Ariane':'Breadcrumb';
/* Visible, discreet breadcrumb (same items as the BreadcrumbList JSON-LD). */
export default function Breadcrumb({items,label}:{items:Crumb[];label?:string}){
 return(<nav className="crumbs" aria-label={label||'Fil d’Ariane'}><ol>{items.map((it,i)=>{const last=i===items.length-1;return(<li key={i}>{it.to&&!last?<L to={it.to}>{it.name}</L>:<span aria-current={last?'page':undefined}>{it.name}</span>}</li>)})}</ol></nav>)}
/* Standard page breadcrumb: Accueil / Page (matches the BreadcrumbList generated in server/seo.ts). */
export function PageCrumbs({lang,k}:{lang:Lang;k:PageKey}){return <Breadcrumb label={crumbLabel(lang)} items={[{name:NAV[lang].home,to:path('home',lang)},{name:NAV[lang][k]}]}/>}
