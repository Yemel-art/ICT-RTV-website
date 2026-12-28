/* Sélecteur de médiathèque (lot 2): réutilise un fichier existant sans nouvel envoi (couvertures d'actualités,
   photos des pages du site, « Utiliser dans… »). Recherche + grille ; Échap ferme ; clic = sélection. */
import {useEffect,useState} from 'react';
type M={id:number;kind:string;path:string;thumb:string|null;title:string;credit:string;altFr?:string;altEn?:string;width:number|null;height:number|null;folderName:string|null};
const H={'X-Requested-With':'ict-admin'};
export default function MediaPicker({open,onClose,onPick,title='Choisir une photo dans la médiathèque',kind='image'}:{open:boolean;onClose:()=>void;onPick:(m:M)=>void;title?:string;kind?:string}){
 const [q,setQ]=useState(''),[list,setList]=useState<M[]|null>(null),[err,setErr]=useState('');
 useEffect(()=>{if(!open)return;setQ('');const k=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose()}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[open,onClose]);
 useEffect(()=>{if(!open)return;const t=setTimeout(()=>{const p=new URLSearchParams();p.set('pageSize','100');p.set('sort','recent');if(q.trim())p.set('q',q.trim());if(kind&&kind!=='all')p.set('type',kind);
  fetch('/api/admin/media?'+p.toString(),{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(j=>{setList(j.items||[]);setErr('')}).catch(()=>{setErr('Chargement de la médiathèque impossible.');setList([])})},220);return()=>clearTimeout(t)},[q,open,kind]);
 if(!open)return null;
 return(<div className="search-ov picker-ov" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="picker-box" role="dialog" aria-modal="true" aria-label={title}>
   <header><h2>{title}</h2><button type="button" className="btn line" onClick={onClose}>Fermer</button></header>
   <p className="note">Le fichier est réutilisé tel quel : aucun nouvel envoi. Les images de la médiathèque sont déjà nettoyées (WebP, sans EXIF ni GPS).</p>
   <div className="f"><label htmlFor="pick-q">Recherche (titre, alt, crédit)</label><input id="pick-q" type="search" autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un fichier…"/></div>
   {err&&<p className="err" role="alert">{err}</p>}
   {list===null&&<p role="status">Chargement…</p>}
   {list&&!list.length&&<p className="note">Aucun fichier ne correspond.</p>}
   <div className="picker-grid">{list&&list.map(m=><button type="button" key={m.id} className="media-card" onClick={()=>{onPick(m);onClose()}} aria-label={'Choisir '+(m.title||m.credit||('fichier '+m.id))}>
    <span className="media-th">{m.kind==='image'?<img src={m.thumb||m.path} alt="" loading="lazy"/>:m.kind==='video'?<video src={m.path} muted preload="metadata"/>:<span className="label">Audio</span>}</span>
    <span className="media-meta"><strong>{m.title||m.credit||('Fichier '+m.id)}</strong><span className="label">{m.kind==='image'?`${m.width||'?'} × ${m.height||'?'} px`:(m.kind==='video'?'Ancienne vidéo (archive)':'Ancien audio')}{m.folderName?' · '+m.folderName:''}</span></span>
   </button>)}</div>
  </div>
 </div>)}
