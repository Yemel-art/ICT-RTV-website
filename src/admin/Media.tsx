/* Médiathèque — version de transition du lot 1 (la grille complète, dossiers, tags, usages et import multiple
   arrivent au lot 2). Elle liste les fichiers existants (images nettoyées + anciennes vidéos/audios lisibles),
   permet la recherche, l'envoi d'une image et la modification des métadonnées selon les droits du lot 4. */
import {useCallback,useEffect,useState} from 'react';
type Role='admin'|'intern';
type M={id:number;kind:string;path:string;thumb:string|null;credit:string;title:string;altFr:string;altEn:string;bytes:number|null;width:number|null;height:number|null;mime:string|null;cleanVersion:number;uploadedBy:number|null;createdAt:string|null;canEdit:boolean;canDelete:boolean};
const H={'X-Requested-With':'ict-admin'};
const fmtBytes=(n:number|null)=>{if(!n)return '—';return n<1024*1024?Math.max(1,Math.round(n/1024))+' Ko':(n/1048576).toFixed(1)+' Mo'};
export default function Media({role='admin',target}:{role?:Role;target?:{q:string;stamp:number}|null}){
 const [list,setList]=useState<M[]|null>(null),[err,setErr]=useState(''),[ok,setOk]=useState(''),[q,setQ]=useState(target?.q||''),[sel,setSel]=useState<M|null>(null),[busy,setBusy]=useState(false),[upBusy,setUpBusy]=useState(false),[del,setDel]=useState(false);
 useEffect(()=>{if(target){setQ(target.q||'')}},[target?.stamp]);
 const load=useCallback(async()=>{try{const r=await fetch('/api/admin/media',{headers:H});if(!r.ok)throw 0;setList(await r.json());setErr('')}catch{setErr('Chargement de la médiathèque impossible.')}},[]);
 useEffect(()=>{load()},[load]);
 const filtered=(list||[]).filter(m=>{const s=q.trim().toLowerCase();if(!s)return true;return [m.title,m.credit,m.altFr,m.altEn,m.path].some(v=>String(v||'').toLowerCase().includes(s))});
 const upload=async(f:File)=>{setUpBusy(true);setErr('');setOk('');try{const fd=new FormData();fd.append('credit','');fd.append('file',f);const r=await fetch('/api/admin/media',{method:'POST',headers:H,body:fd});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Envoi impossible.');setOk('Image envoyée et nettoyée (WebP, sans EXIF ni GPS).');await load()}catch(x){setErr((x as Error).message)}setUpBusy(false)};
 const save=async(m:M)=>{setBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/media/'+m.id,{method:'PATCH',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({title:m.title,altFr:m.altFr,altEn:m.altEn,credit:m.credit})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Enregistrement impossible.');setOk('Métadonnées enregistrées.');setSel(null);await load()}catch(x){setErr((x as Error).message)}setBusy(false)};
 const remove=async(m:M)=>{setBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/media/'+m.id,{method:'DELETE',headers:H});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Suppression impossible.');setDel(false);setSel(null);setOk('Fichier supprimé.');await load()}catch(x){setErr((x as Error).message)}setBusy(false)};
 return(<div className="media-adm">
 <header className="page-head"><div><p className="label">Ressources</p><h1>Médiathèque</h1><p className="note">{list?`${list.length} fichier${list.length>1?'s':''}`:'Chargement…'} · Images nettoyées à l’envoi (WebP, sans EXIF ni GPS) ; les vidéos et audios ne sont plus hébergés (liens YouTube).</p></div>
  <label className="btn file">{upBusy?'Envoi…':'Importer une image'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={upBusy} aria-label="Importer une image" onChange={e=>{const f=e.target.files?.[0];if(f)upload(f);e.target.value=''}}/></label></header>
 <div className="red-filters"><div className="f red-search"><label htmlFor="media-q">Recherche (titre, alt, crédit)</label><input id="media-q" type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un fichier…"/></div></div>
 {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}
 {list===null&&!err&&<p role="status">Chargement…</p>}
 {list!==null&&!filtered.length&&<p className="note">{q?'Aucun fichier ne correspond à cette recherche.':'Aucun fichier pour le moment.'}</p>}
 <div className="media-grid">{filtered.map(m=><button type="button" key={m.id} className="media-card" aria-label={'Ouvrir '+(m.title||m.credit||('fichier '+m.id))} onClick={()=>{setSel(m);setDel(false);setErr('');setOk('')}}>
  <span className="media-th">{m.kind==='image'?<img src={m.thumb||m.path} alt="" loading="lazy" decoding="async"/>:m.kind==='video'?<video src={m.path} muted preload="metadata"/>:<span className="label">Audio</span>}</span>
  <span className="media-meta"><strong>{m.title||m.credit||('Fichier '+m.id)}</strong><span className="label">{m.kind==='image'?`${m.width||'?'} × ${m.height||'?'} px · ${fmtBytes(m.bytes)}`:`${m.kind} · archive lisible`}{m.cleanVersion?' · Nettoyé':''}</span></span>
 </button>)}</div>
 {sel&&<aside className="media-drawer" role="dialog" aria-modal="false" aria-labelledby="media-drawer-t">
  <header><div><p className="label">Fiche fichier</p><h2 id="media-drawer-t">{sel.title||sel.credit||('Fichier '+sel.id)}</h2></div><button type="button" className="btn line" onClick={()=>setSel(null)}>Fermer</button></header>
  <div className="media-drawer-body">
   <div className="media-prev">{sel.kind==='image'?<img src={sel.path} alt={sel.altFr||''}/>:sel.kind==='video'?<video src={sel.path} controls preload="metadata"/>:<p className="note">Fichier audio (archive) : <a href={sel.path} target="_blank" rel="noreferrer">ouvrir</a></p>}</div>
   <p className="note">{sel.kind==='image'?'Badge Nettoyé · sans GPS ni EXIF (WebP)':sel.kind==='video'?'Ancienne vidéo hébergée : conservée et lisible, jamais supprimée.':'Ancien audio hébergé : conservé et lisible.'}</p>
   {sel.canEdit?<form className="form" onSubmit={e=>{e.preventDefault();save(sel)}}>
    <div className="f"><label htmlFor="m-title">Titre</label><input id="m-title" value={sel.title} onChange={e=>setSel({...sel,title:e.target.value})}/></div>
    <div className="f"><label htmlFor="m-altfr">Texte alternatif (FR)</label><input id="m-altfr" value={sel.altFr} onChange={e=>setSel({...sel,altFr:e.target.value})}/></div>
    <div className="f"><label htmlFor="m-alten">Texte alternatif (EN)</label><input id="m-alten" value={sel.altEn} onChange={e=>setSel({...sel,altEn:e.target.value})}/></div>
    <div className="f"><label htmlFor="m-credit">Crédit</label><input id="m-credit" value={sel.credit} onChange={e=>setSel({...sel,credit:e.target.value})}/></div>
    <dl className="det"><div><dt>Format</dt><dd>{sel.mime||sel.kind}</dd></div><div><dt>Dimensions</dt><dd>{sel.width&&sel.height?`${sel.width} × ${sel.height} px`:'—'}</dd></div><div><dt>Poids</dt><dd>{fmtBytes(sel.bytes)}</dd></div><div><dt>Ajouté le</dt><dd>{sel.createdAt?new Date(sel.createdAt).toLocaleString('fr-FR'):'—'}</dd></div></dl>
    <div className="acts"><button className="btn" disabled={busy}>{busy?'Enregistrement…':'Enregistrer les métadonnées'}</button></div>
   </form>:<p className="note">Fichier d’un autre auteur : métadonnées en lecture seule.</p>}
   <p className="note">Dossiers, tags, usages « Utilisé dans » et réutilisation arrivent au lot 2.</p>
   {sel.canDelete&&(sel.kind==='image'?(del?<div className="acts"><button type="button" className="btn line" disabled={busy} onClick={()=>remove(sel)}>Confirmer la suppression</button><button type="button" className="btn line" onClick={()=>setDel(false)}>Annuler</button></div>:<button type="button" className="btn line" onClick={()=>setDel(true)}>Supprimer le fichier</button>):<p className="note">Archive : ce fichier ne peut pas être supprimé.</p>)}
  </div>
 </aside>}
 </div>)}
