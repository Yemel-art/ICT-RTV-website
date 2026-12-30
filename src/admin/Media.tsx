/* Médiathèque unique (lot 2) : colonne dossiers, bande de tags, recherche, type, tri, grille/liste, import multiple
   avec résultat par fichier (ajouté / doublon réutilisé / refusé), fiche fichier (tiroir desktop, panneau mobile) avec
   métadonnées, dossier, tags, « Utilisé dans » et suppression protégée (admin, jamais un fichier utilisé ni une
   ancienne vidéo/audio). Le sélecteur MediaPicker réutilise un fichier sans nouvel envoi. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {uploadMedia,UploadBar} from './upload';
import type {UploadProgress} from './upload';
type Role='admin'|'intern';
type Tag={id:number;name:string;slug:string;count?:number};
type Folder={id:number;name:string;slug:string;pageKey:string|null;eventItemId:number|null;position:number;count?:number};
type Usage={ref_type:string;ref_id:number|null;ref_key:string;ref_field:string;label:string|null;url:string|null};
type M={id:number;kind:string;path:string;thumb:string|null;credit:string;title:string;altFr:string;altEn:string;bytes:number|null;width:number|null;height:number|null;mime:string|null;cleanVersion:number;cleanedAt:string|null;sha256Stored:string|null;sha256Original:string|null;originalName:string|null;uploadedBy:number|null;uploader:string|null;createdAt:string|null;folderId:number|null;folderName:string|null;tags:Tag[];usageCount:number;canEdit:boolean;canDelete:boolean;usages?:Usage[]};
type Data={items:M[];total:number;page:number;pageSize:number;pages:number;folders:Folder[];tags:Tag[];counts:{total:number;unclassified:number}};
type UpResult={name:string;preview:string;status:'waiting'|'uploading'|'added'|'duplicate'|'error';msg:string;prog?:UploadProgress|null};
const H={'X-Requested-With':'ict-admin'};
const fmtBytes=(n:number|null)=>{if(!n)return '—';return n<1024*1024?Math.max(1,Math.round(n/1024))+' Ko':(n/1048576).toFixed(1)+' Mo'};
const extOf=(m:M)=>{const p=m.mime||'';if(p==='image/webp')return 'WebP';if(p==='video/mp4')return 'MP4';if(p==='audio/mpeg')return 'MP3';if(p==='audio/mp4')return 'M4A';const e=String(m.path||'').split('.').pop()||'';return e.toUpperCase()||m.kind};
const dt=(s:string|null)=>{if(!s)return '—';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
export type MediaOpen={kind:'item';type:string;label:string}|{kind:'slot';page:string}|{kind:'setting';tab:string};
export default function Media({role='admin',target,onOpen}:{role?:Role;target?:{q:string;stamp:number}|null;onOpen?:(o:MediaOpen)=>void}){
 const [data,setData]=useState<Data|null>(null),[err,setErr]=useState(''),[ok,setOk]=useState(''),[q,setQ]=useState(target?.q||''),[dq,setDq]=useState(target?.q||'');
 const [folder,setFolder]=useState('all'),[type,setType]=useState('all'),[tag,setTag]=useState(''),[sort,setSort]=useState('recent'),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(24),[view,setView]=useState<'grid'|'list'>('grid');
 const [sel,setSel]=useState<M|null>(null),[form,setForm]=useState({title:'',altFr:'',altEn:'',credit:'',folderId:'' as string,tags:''}),[busy,setBusy]=useState(false),[del,setDel]=useState(false);
 const [results,setResults]=useState<UpResult[]|null>(null),[upBusy,setUpBusy]=useState(false);
 const [newFolder,setNewFolder]=useState<string|null>(null),[folderEdit,setFolderEdit]=useState<Folder|null>(null),[useIn,setUseIn]=useState<{id:string;label:string;page:string}[]|null>(null);
 const fileRef=useRef<HTMLInputElement>(null),previewsRef=useRef<string[]>([]);
 useEffect(()=>()=>{previewsRef.current.forEach(u=>URL.revokeObjectURL(u));previewsRef.current=[]},[]);
 useEffect(()=>{if(target){setQ(target.q||'');setDq(target.q||'');setPage(1)}},[target?.stamp]);
 useEffect(()=>{const t=setTimeout(()=>{setDq(q.trim());setPage(1)},220);return()=>clearTimeout(t)},[q]);
 const load=useCallback(async()=>{try{const p=new URLSearchParams();if(dq)p.set('q',dq);if(folder!=='all')p.set('folder',folder);if(type!=='all')p.set('type',type);if(tag)p.set('tag',tag);p.set('sort',sort);p.set('page',String(page));p.set('pageSize',String(pageSize));
  const r=await fetch('/api/admin/media?'+p.toString(),{headers:H});if(!r.ok)throw 0;const j:Data=await r.json();setData(j);setErr('')}catch{setErr('Chargement de la médiathèque impossible.')}},[dq,folder,type,tag,sort,page,pageSize]);
 useEffect(()=>{load()},[load]);
 const refreshDetail=useCallback(async(id:number)=>{try{const r=await fetch('/api/admin/media/'+id,{headers:H});if(!r.ok)throw 0;const m:M=await r.json();setSel(m);setForm({title:m.title,altFr:m.altFr,altEn:m.altEn,credit:m.credit,folderId:m.folderId?String(m.folderId):'',tags:m.tags.map(t=>t.name).join(', ')});setDel(false)}catch{setErr('Fiche fichier indisponible.')}},[]);
 const open=async(m:M)=>{setErr('');setOk('');await refreshDetail(m.id)};
 const close=()=>{setSel(null);setUseIn(null);setDel(false)};
 const total=data?.counts.total??0,unclass=data?.counts.unclassified??0;
 const choose=(f:string)=>{setFolder(f);setPage(1)};
 const save=async()=>{if(!sel)return;setBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/media/'+sel.id,{method:'PATCH',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({title:form.title,altFr:form.altFr,altEn:form.altEn,credit:form.credit,folderId:form.folderId?Number(form.folderId):null,tags:form.tags.split(',').map(s=>s.trim()).filter(Boolean)})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Enregistrement impossible.');setOk('Fichier enregistré.');await refreshDetail(sel.id);await load()}catch(x){setErr((x as Error).message)}setBusy(false)};
 const remove=async()=>{if(!sel)return;setBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/media/'+sel.id,{method:'DELETE',headers:H});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Suppression impossible.');setOk('Fichier supprimé.');close();await load()}catch(x){setErr((x as Error).message);await refreshDetail(sel.id).catch(()=>{})}setBusy(false)};
 const clearResults=()=>{previewsRef.current.forEach(u=>URL.revokeObjectURL(u));previewsRef.current=[];setResults(null)};
 const importFiles=async(files:FileList|File[])=>{const arr=Array.from(files);if(!arr.length)return;setUpBusy(true);setErr('');setOk('');
  previewsRef.current.forEach(u=>URL.revokeObjectURL(u));
  const rows:UpResult[]=arr.map(f=>({name:f.name,preview:URL.createObjectURL(f),status:'waiting',msg:'En attente…',prog:null}));
  previewsRef.current=rows.map(r=>r.preview);setResults(rows);
  for(let i=0;i<arr.length;i++){
   const f=arr[i];
   setResults(rs=>rs?rs.map((r,k)=>k===i?{...r,status:'uploading',msg:'Envoi…',prog:{phase:'upload',percent:0}}:r):rs);
   try{
    const j=await uploadMedia(f,'',p=>setResults(rs=>rs?rs.map((r,k)=>k===i?{...r,prog:p}:r):rs));
    setResults(rs=>rs?rs.map((r,k)=>k===i?{...r,status:j.duplicate?'duplicate':'added',prog:null,msg:j.duplicate?'Doublon : fichier existant réutilisé (aucun nouvel envoi).':'Ajouté et nettoyé (WebP, sans EXIF ni GPS).'}:r):rs);
   }catch(x){
    setResults(rs=>rs?rs.map((r,k)=>k===i?{...r,status:'error',prog:null,msg:(x as Error).message||'Envoi impossible.'}:r):rs);
   }
  }
  setUpBusy(false);await load()};
 const createFolder=async()=>{const name=(newFolder||'').trim();if(!name)return;setBusy(true);setErr('');try{const r=await fetch('/api/admin/media/folders',{method:'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({name})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Création impossible.');setNewFolder(null);setOk('Dossier créé.');await load()}catch(x){setErr((x as Error).message)}setBusy(false)};
 const renameFolder=async()=>{if(!folderEdit)return;setBusy(true);setErr('');try{const r=await fetch('/api/admin/media/folders/'+folderEdit.id,{method:'PATCH',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({name:folderEdit.name})});if(!r.ok)throw new Error('Renommage impossible.');setFolderEdit(null);await load()}catch(x){setErr((x as Error).message)}setBusy(false)};
 const deleteFolder=async(f:Folder)=>{setBusy(true);setErr('');try{const r=await fetch('/api/admin/media/folders/'+f.id,{method:'DELETE',headers:H});if(!r.ok)throw new Error();if(String(folder)===String(f.id))setFolder('all');await load()}catch{setErr('Suppression du dossier impossible.')}setBusy(false)};
 const openUseIn=async()=>{if(!sel||role!=='admin')return;setErr('');try{const r=await fetch('/api/admin/pages',{headers:H});if(!r.ok)throw new Error();const j=await r.json();const list:{id:string;label:string;page:string}[]=[];for(const p of j.pages){for(const s of [...(p.slots||[]),...(p.sharedSlots||[])])list.push({id:s.id,label:s.label,page:p.key})}setUseIn(list)}catch{setErr('Liste des emplacements indisponible.')}};
 const assignSlot=async(slotId:string)=>{if(!sel)return;setBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/slots/'+encodeURIComponent(slotId),{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({mediaId:sel.id})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Association impossible.');setOk('Fichier associé à l’emplacement '+slotId+'.');setUseIn(null);await refreshDetail(sel.id);await load()}catch(x){setErr((x as Error).message)}setBusy(false)};
 const openUsage=(u:Usage)=>{if(!onOpen)return;if(u.ref_type==='slot'&&u.url?.startsWith('/admin#pages/'))onOpen({kind:'slot',page:u.url.slice('/admin#pages/'.length)});else if(u.ref_type==='item'&&u.url?.startsWith('/admin#item/')){const t=u.url.split('/')[2];onOpen({kind:'item',type:t,label:u.label||''})}else if(u.ref_type==='setting')onOpen({kind:'setting',tab:u.url?.endsWith('/pt')?'pt':u.url?.endsWith('/cr')?'cr':'s'})};
 const folderOptions=data?.folders||[],tagOptions=(data?.tags||[]).filter(t=>t.count&&t.count>0);
 return(<div className="media-adm">
  <header className="page-head"><div><p className="label">Ressources</p><h1>Médiathèque</h1><p className="note">{data?`${total} fichier${total>1?'s':''} · ${unclass} non classé${unclass>1?'s':''}`:'Chargement…'} · Nettoyage à l’import (WebP, sans EXIF ni GPS) ; vidéos et audios sur YouTube, les anciens fichiers restent lisibles.</p></div>
   <div className="acts">{role==='admin'&&<button type="button" className="btn line" onClick={()=>setNewFolder('')}>+ Nouveau dossier</button>}<button type="button" className="btn" disabled={upBusy} onClick={()=>fileRef.current?.click()}>{upBusy?'Envoi en cours…':'Importer des fichiers'}</button><input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr" aria-label="Importer des fichiers (images)" onChange={e=>{if(e.target.files)importFiles(e.target.files);e.target.value=''}}/></div></header>
  {newFolder!==null&&<div className="media-newfolder"><div className="f"><label htmlFor="nf-name">Nom du nouveau dossier</label><input id="nf-name" value={newFolder} maxLength={60} autoFocus onChange={e=>setNewFolder(e.target.value)} placeholder="ex. Reportage campus"/></div><div className="acts"><button type="button" className="btn" disabled={busy||!newFolder.trim()} onClick={createFolder}>Créer le dossier</button><button type="button" className="btn line" onClick={()=>setNewFolder(null)}>Annuler</button></div></div>}
  {results&&<div className="media-results" role="status"><header><strong>{upBusy?'Import en cours…':'Import terminé'}</strong><button type="button" className="linkbtn" disabled={upBusy} onClick={clearResults}>Fermer</button></header><ul>{results.map((r,i)=><li key={i}><span className="media-res-th"><img src={r.preview} alt=""/></span><span className="media-res-name">{r.name}</span><span className="media-res-state">{r.status==='uploading'&&r.prog?<UploadBar progress={r.prog} compact/>:<span className={r.status==='error'?'err':r.status==='duplicate'?'tag pending':r.status==='added'?'tag completed':''}>{r.msg}</span>}</span></li>)}</ul></div>}
  {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}
  <div className="media-layout">
   <aside className="media-folders" aria-label="Dossiers"><p className="label">Dossiers</p>
    <button type="button" aria-pressed={folder==='all'} className={folder==='all'?'on':''} onClick={()=>choose('all')}><span>Tous les fichiers</span><span className="cnt">{total}</span></button>
    <button type="button" aria-pressed={folder==='none'} className={folder==='none'?'on':''} onClick={()=>choose('none')}><span>Non classés</span><span className="cnt">{unclass}</span></button>
    {folderOptions.map(f=><div className="media-folder-row" key={f.id}><button type="button" aria-pressed={String(folder)===String(f.id)} className={String(folder)===String(f.id)?'on':''} onClick={()=>choose(String(f.id))}><span>{f.name}</span><span className="cnt">{f.count||0}</span></button>
     {role==='admin'&&<span className="media-folder-tools"><button type="button" className="linkbtn" title={'Renommer '+f.name} aria-label={'Renommer '+f.name} onClick={()=>setFolderEdit({...f})}>✎</button><button type="button" className="linkbtn" title={'Supprimer '+f.name} aria-label={'Supprimer '+f.name} onClick={()=>deleteFolder(f)}>×</button></span>}</div>)}
   </aside>
   <div className="media-main">
    <div className="red-filters media-tools">
     <div className="f red-search"><label htmlFor="media-q">Recherche (titre, alt, tag, crédit)</label><input id="media-q" type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un fichier…"/></div>
     <div className="f"><label htmlFor="media-type">Type</label><select id="media-type" value={type} onChange={e=>{setType(e.target.value);setPage(1)}}><option value="all">Tous</option><option value="image">Images</option><option value="video">Vidéos (archives)</option><option value="audio">Audios (archives)</option></select></div>
     <div className="f"><label htmlFor="media-sort">Tri</label><select id="media-sort" value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}}><option value="recent">Plus récents</option><option value="oldest">Plus anciens</option><option value="title">Titre A→Z</option><option value="size">Poids (lourd d’abord)</option></select></div>
     <div className="f"><label htmlFor="media-size">Par page</label><select id="media-size" value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}>{[12,24,48,96].map(n=><option key={n} value={n}>{n}</option>)}</select></div>
     <div className="media-viewtog" role="group" aria-label="Affichage"><button type="button" aria-pressed={view==='grid'} className={view==='grid'?'on':''} onClick={()=>setView('grid')}>Grille</button><button type="button" aria-pressed={view==='list'} className={view==='list'?'on':''} onClick={()=>setView('list')}>Liste</button></div>
    </div>
    {!!tagOptions.length&&<div className="media-tags" role="group" aria-label="Filtrer par tag">{tagOptions.map(t=><button type="button" key={t.slug} aria-pressed={tag===t.slug} className={'tag '+(tag===t.slug?'completed':'')} onClick={()=>{setTag(tag===t.slug?'':t.slug);setPage(1)}}>#{t.name} <span>{t.count}</span></button>)}</div>}
    {!data&&!err&&<p role="status">Chargement…</p>}
    {data&&!data.items.length&&<p className="note">{q||folder!=='all'||tag||type!=='all'?'Aucun fichier ne correspond à ces filtres.':'Aucun fichier pour le moment.'}</p>}
    {data&&!!data.items.length&&(view==='grid'?
     <div className="media-grid">{data.items.map(m=><button type="button" key={m.id} className="media-card" aria-label={'Ouvrir '+(m.title||m.credit||('fichier '+m.id))} onClick={()=>open(m)}>
      <span className="media-th">{m.kind==='image'?<img src={m.thumb||m.path} alt="" loading="lazy" decoding="async"/>:m.kind==='video'?<video src={m.path} muted preload="metadata"/>:<span className="label">Audio</span>}<span className="media-fmt label">{extOf(m)}</span></span>
      <span className="media-meta"><strong>{m.title||m.credit||('Fichier '+m.id)}</strong><span className="label">{m.kind==='image'?`${m.width||'?'} × ${m.height||'?'} px · ${fmtBytes(m.bytes)}`:`${m.kind==='video'?'Vidéo':'Audio'} · archive lisible`}</span><span className="media-badges"><span className={'tag '+(m.usageCount?'pending':'completed')}>{m.usageCount?`Utilisé · ${m.usageCount}`:'Libre'}</span>{m.folderName&&<span className="note">{m.folderName}</span>}</span></span>
     </button>)}</div>:
     <div className="media-table" role="table" aria-label="Fichiers de la médiathèque"><div className="media-tr head" role="row"><span>Aperçu</span><span>Titre / crédit</span><span>Format</span><span>Dimensions</span><span>Poids</span><span>Dossier</span><span>Usage</span></div>
      {data.items.map(m=><button type="button" key={m.id} role="row" className="media-tr" onClick={()=>open(m)}><span className="media-tr-th">{m.kind==='image'?<img src={m.thumb||m.path} alt="" loading="lazy"/>:<span className="label">{m.kind}</span>}</span><span><strong>{m.title||m.credit||('Fichier '+m.id)}</strong>{m.tags.length>0&&<span className="note"> · {m.tags.map(t=>'#'+t.name).join(' ')}</span>}</span><span>{extOf(m)}</span><span>{m.kind==='image'?`${m.width||'?'} × ${m.height||'?'}`:'—'}</span><span>{fmtBytes(m.bytes)}</span><span>{m.folderName||'Non classé'}</span><span>{m.usageCount?`Utilisé · ${m.usageCount}`:'Libre'}</span></button>)}</div>)}
    {data&&data.pages>1&&<nav className="adm-pager" aria-label="Pagination de la médiathèque"><button type="button" className="btn line" disabled={page<=1} onClick={()=>setPage(page-1)}>← Précédent</button><span className="note" role="status">Page {page} / {data.pages} · {data.total} fichier{data.total>1?'s':''}</span><button type="button" className="btn line" disabled={page>=data.pages} onClick={()=>setPage(page+1)}>Suivant →</button></nav>}
   </div>
  </div>
  {folderEdit&&<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)setFolderEdit(null)}}><div className="adm-more" role="dialog" aria-modal="true" aria-label="Renommer le dossier"><header><strong>Renommer le dossier</strong><button type="button" className="btn line" onClick={()=>setFolderEdit(null)}>Fermer</button></header><div className="f"><label htmlFor="rf-name">Nom</label><input id="rf-name" value={folderEdit.name} maxLength={60} onChange={e=>setFolderEdit({...folderEdit,name:e.target.value})}/></div><div className="acts"><button type="button" className="btn" disabled={busy||!folderEdit.name.trim()} onClick={renameFolder}>Enregistrer</button></div></div></div>}
  {sel&&<aside className="media-drawer" role="dialog" aria-modal="true" aria-labelledby="media-drawer-t">
   <header><div><p className="label">Fiche fichier</p><h2 id="media-drawer-t">{sel.title||sel.credit||('Fichier '+sel.id)}</h2></div><button type="button" className="btn line" onClick={close}>Fermer</button></header>
   <div className="media-drawer-body">
    <div className="media-prev">{sel.kind==='image'?<img src={sel.path} alt={sel.altFr||''}/>:sel.kind==='video'?<video src={sel.path} controls preload="metadata"/>:<p className="note">Fichier audio (archive) : <a href={sel.path} target="_blank" rel="noreferrer">ouvrir ↗</a></p>}</div>
    <div className="media-badges"><span className={'tag '+(sel.cleanVersion?'completed':'pending')}>{sel.cleanVersion?'Nettoyé':'Historique'}</span><span className="tag">{extOf(sel)}</span>{sel.cleanVersion?<span className="note">Sans GPS ni EXIF</span>:<span className="note">Image historique : pas encore nettoyée (lot 3b)</span>}</div>
    {sel.canEdit?<form className="form" onSubmit={e=>{e.preventDefault();save()}}>
     <div className="f"><label htmlFor="m-title">Titre</label><input id="m-title" value={form.title} maxLength={200} onChange={e=>setForm({...form,title:e.target.value})}/></div>
     <div className="f"><label htmlFor="m-altfr">Texte alternatif (FR)</label><input id="m-altfr" value={form.altFr} maxLength={300} onChange={e=>setForm({...form,altFr:e.target.value})}/></div>
     <div className="f"><label htmlFor="m-alten">Texte alternatif (EN)</label><input id="m-alten" value={form.altEn} maxLength={300} onChange={e=>setForm({...form,altEn:e.target.value})}/></div>
     <div className="f"><label htmlFor="m-credit">Crédit</label><input id="m-credit" value={form.credit} maxLength={200} onChange={e=>setForm({...form,credit:e.target.value})}/></div>
     <div className="f"><label htmlFor="m-folder">Dossier</label><select id="m-folder" value={form.folderId} onChange={e=>setForm({...form,folderId:e.target.value})}><option value="">Non classé</option>{folderOptions.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
     <div className="f"><label htmlFor="m-tags">Tags (séparés par des virgules)</label><input id="m-tags" value={form.tags} onChange={e=>setForm({...form,tags:e.target.value})} placeholder="ex. campus, portrait"/></div>
     <dl className="det"><div><dt>Format</dt><dd>{sel.mime||sel.kind}</dd></div><div><dt>Dimensions</dt><dd>{sel.width&&sel.height?`${sel.width} × ${sel.height} px`:'—'}</dd></div><div><dt>Poids</dt><dd>{fmtBytes(sel.bytes)}</dd></div><div><dt>Date</dt><dd>{dt(sel.createdAt)}</dd></div><div><dt>Auteur</dt><dd>{sel.uploader||'—'}</dd></div>{sel.originalName&&<div><dt>Nom d’origine</dt><dd>{sel.originalName}</dd></div>}{sel.sha256Stored&&<div><dt>Empreinte</dt><dd className="mono">{sel.sha256Stored.slice(0,16)}…</dd></div>}</dl>
     <div className="acts"><button className="btn" disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button>{role==='admin'&&<button type="button" className="btn line" disabled={busy} onClick={openUseIn}>Utiliser dans…</button>}</div>
    </form>:<><p className="note">Fichier d’un autre auteur : métadonnées en lecture seule.</p><dl className="det"><div><dt>Format</dt><dd>{sel.mime||sel.kind}</dd></div><div><dt>Dimensions</dt><dd>{sel.width&&sel.height?`${sel.width} × ${sel.height} px`:'—'}</dd></div><div><dt>Dossier</dt><dd>{sel.folderName||'Non classé'}</dd></div><div><dt>Date</dt><dd>{dt(sel.createdAt)}</dd></div><div><dt>Auteur</dt><dd>{sel.uploader||'—'}</dd></div></dl></>}
    <section className="media-usages"><h3>Utilisé dans ({sel.usages?.length||0})</h3>
     {!sel.usages?.length?<p className="note">Libre : ce fichier n’est utilisé nulle part sur le site.</p>:<ul>{(sel.usages||[]).map((u,i)=><li key={i}>{onOpen&&u.url?<button type="button" className="linkbtn" onClick={()=>openUsage(u)}>{u.label||u.ref_key}</button>:<span>{u.label||u.ref_key}</span>}<span className="note"> · {u.ref_type==='slot'?'Emplacement':u.ref_type==='item'?'Contenu':'Réglage'}</span></li>)}</ul>}
    </section>
    {sel.canDelete&&(sel.kind==='image'?((sel.usages?.length||0)>0?<p className="note">Suppression impossible : ce fichier est utilisé ({sel.usages!.length}). Retirez-le d’abord de ses usages.</p>:(del?<div className="acts"><button type="button" className="btn line" disabled={busy} onClick={remove}>Confirmer la suppression du fichier</button><button type="button" className="btn line" onClick={()=>setDel(false)}>Annuler</button></div>:<button type="button" className="btn line" onClick={()=>setDel(true)}>Supprimer le fichier</button>)):<p className="note">Ancienne vidéo/audio : conservée et lisible, jamais supprimée.</p>)}
   </div>
  </aside>}
  {useIn&&<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)setUseIn(null)}}><div className="picker-box" role="dialog" aria-modal="true" aria-label="Utiliser dans un emplacement"><header><h2>Utiliser dans…</h2><button type="button" className="btn line" onClick={()=>setUseIn(null)}>Fermer</button></header><p className="note">Associer ce fichier à un emplacement du site (le remplacement n’affecte pas les autres emplacements qui utilisent la même photo).</p><div className="picker-grid">{useIn.slice(0,80).map(s=><button type="button" key={s.id} className="btn line" disabled={busy} onClick={()=>assignSlot(s.id)}>{s.label}</button>)}</div></div></div>}
 </div>)}
