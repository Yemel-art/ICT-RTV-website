/* Recherche globale (lot 1): palette ouverte au clic ou par Ctrl/Cmd+K. Les résultats sont filtrés côté serveur selon
   le rôle (jamais de brouillon d'autrui ni de demande pour un stagiaire). Échap ferme, Tab parcourt les résultats. */
import {useEffect,useRef,useState} from 'react';
type Res={q:string;items:{id:number;type:string;slug:string;label:string;status:string;live:boolean;readOnly:boolean}[];media:{id:number;kind:string;path:string;thumb:string|null;title:string;credit:string}[];pages:{key:string;label:string;url:string;slotsTotal:number;slotsFilled:number}[];slots:{id:string;label:string;page:string}[];requests:{kind:string;id:number;label:string;created_at:string;status:string}[]};
const H={'X-Requested-With':'ict-admin'};
const S_LABEL:Record<string,string>={draft:'Brouillon',pending:'À valider',changes:'À corriger',published:'Publié'};
const TYPE_LABEL:Record<string,string>={news:'Actualité',events:'Événement',podcasts:'Podcast',team:'Équipe',shows:'Émission',stats:'Chiffre',radio:'Programme'};
export type Pick={kind:'item'|'media'|'page'|'slot'|'quote'|'message';value:any};
export default function SearchPalette({open,onClose,onPick}:{open:boolean;onClose:()=>void;onPick:(p:Pick)=>void}){
 const [q,setQ]=useState(''),[res,setRes]=useState<Res|null>(null),[busy,setBusy]=useState(false),[err,setErr]=useState('');const inp=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(open){setQ('');setRes(null);setErr('');setTimeout(()=>inp.current?.focus(),30)}},[open]);
 useEffect(()=>{if(!open)return;const k=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose()}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[open,onClose]);
 useEffect(()=>{if(!open)return;const s=q.trim();if(!s){setRes(null);setBusy(false);return}setBusy(true);const t=setTimeout(()=>{fetch('/api/admin/search?q='+encodeURIComponent(s),{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then((j:Res)=>{setRes(j);setErr('');setBusy(false)}).catch(()=>{setErr('Recherche impossible. Réessayez.');setBusy(false)})},220);return()=>clearTimeout(t)},[q,open]);
 if(!open)return null;
 const pick=(p:Pick)=>{onPick(p);onClose()};
 const total=res?res.items.length+res.media.length+res.pages.length+res.slots.length+res.requests.length:0;
 return(<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="search-pal" role="dialog" aria-modal="true" aria-label="Recherche globale">
   <header><label htmlFor="gp-q" className="sr">Recherche globale</label><input ref={inp} id="gp-q" type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un article, un média, une page, un emplacement…" autoComplete="off"/><button type="button" className="btn line" onClick={onClose}>Échap</button></header>
   <div className="search-res" aria-live="polite">
    {busy&&<p className="note" role="status">Recherche…</p>}{err&&<p className="err" role="alert">{err}</p>}
    {!busy&&!err&&res&&!total&&<p className="note">Aucun résultat pour « {res.q} ».</p>}
    {res&&res.items.length>0&&<section><h3 className="label">Contenus</h3><ul>{res.items.map(x=><li key={x.type+'-'+x.id}><button type="button" onClick={()=>pick({kind:'item',value:x})}><span><strong>{x.label}</strong><span className="note"> · {TYPE_LABEL[x.type]||x.type} · {S_LABEL[x.status]||x.status}{x.readOnly?' · lecture seule':''}</span></span><span className="label">{x.live&&x.status!=='published'?'Révision':'Ouvrir'} →</span></button></li>)}</ul></section>}
    {res&&res.media.length>0&&<section><h3 className="label">Médias</h3><ul>{res.media.map(m=><li key={m.id}><button type="button" onClick={()=>pick({kind:'media',value:m})}><span><strong>{m.title||m.credit||('Fichier '+m.id)}</strong><span className="note"> · {m.kind}</span></span><span className="label">Ouvrir →</span></button></li>)}</ul></section>}
    {res&&res.pages.length>0&&<section><h3 className="label">Pages du site</h3><ul>{res.pages.map(p=><li key={p.key}><button type="button" onClick={()=>pick({kind:'page',value:p})}><span><strong>{p.label}</strong><span className="note"> · {p.slotsFilled}/{p.slotsTotal} photos</span></span><span className="label">Ouvrir →</span></button></li>)}</ul></section>}
    {res&&res.slots.length>0&&<section><h3 className="label">Emplacements photo</h3><ul>{res.slots.map(s=><li key={s.id}><button type="button" onClick={()=>pick({kind:'slot',value:s})}><span><strong>{s.label}</strong><span className="note"> · {s.id}</span></span><span className="label">Voir →</span></button></li>)}</ul></section>}
    {res&&res.requests.length>0&&<section><h3 className="label">Demandes</h3><ul>{res.requests.map(r=><li key={r.kind+'-'+r.id}><button type="button" onClick={()=>pick({kind:r.kind==='quote'?'quote':'message',value:r})}><span><strong>{r.label}</strong><span className="note"> · {r.kind==='quote'?'Devis':'Message'}</span></span><span className="label">Ouvrir →</span></button></li>)}</ul></section>}
   </div>
   <footer className="note">Entrée pour ouvrir · Échap pour fermer · la recherche respecte vos droits.</footer>
  </div>
 </div>)}
