import L from './L';
export type Crumb={name:string;to?:string};
/* Visible, discreet breadcrumb (same items as the BreadcrumbList JSON-LD). */
export default function Breadcrumb({items,label}:{items:Crumb[];label?:string}){
 return(<nav className="crumbs" aria-label={label||'Fil d’Ariane'}><ol>{items.map((it,i)=>{const last=i===items.length-1;return(<li key={i}>{it.to&&!last?<L to={it.to}>{it.name}</L>:<span aria-current={last?'page':undefined}>{it.name}</span>}</li>)})}</ol></nav>)}
