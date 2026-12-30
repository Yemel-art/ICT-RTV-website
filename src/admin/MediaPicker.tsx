/* Sélecteur de médiathèque (lot 2, étendu déc. 2026) : réutilise un fichier existant sans nouvel envoi
   (couvertures d'actualités, photos des pages du site, « Utiliser dans… ») OU envoie une photo depuis
   l'ordinateur sans quitter la page (recadrage au format de l'emplacement, barre de progression, aperçu
   immédiat avant conversion WebP). Recherche + grille ; Échap ferme ; clic = sélection. */
import {useEffect,useState} from 'react';
import Cropper from './Cropper';
import {uploadMedia,UploadBar,useObjectUrl} from './upload';
import type {UploadProgress} from './upload';
type M={id:number;kind:string;path:string;thumb:string|null;title:string;credit:string;altFr?:string;altEn?:string;width:number|null;height:number|null;folderName:string|null;uploaded?:boolean};
const H={'X-Requested-With':'ict-admin'};
export default function MediaPicker({open,onClose,onPick,title='Choisir une photo dans la médiathèque',kind='image',uploadRatio,uploadLabel}:{open:boolean;onClose:()=>void;onPick:(m:M)=>void;title?:string;kind?:string;uploadRatio?:string;uploadLabel?:string}){
 const [q,setQ]=useState(''),[list,setList]=useState<M[]|null>(null),[err,setErr]=useState('');
 const [crop,setCrop]=useState<File|null>(null),[creditIn,setCreditIn]=useState(''),[previewFile,setPreviewFile]=useState<File|null>(null),[prog,setProg]=useState<UploadProgress|null>(null),[busy,setBusy]=useState(false);
 const preview=useObjectUrl(previewFile);
 /* Reset de l'état uniquement à l'ouverture (ne pas dépendre de crop/busy, sinon le recadrage se referme aussitôt). */
 useEffect(()=>{if(!open)return;setQ('');setErr('');setCrop(null);setPreviewFile(null);setProg(null);setBusy(false);setCreditIn('');},[open]);
 useEffect(()=>{if(!open)return;
  const k=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!crop&&!busy){e.preventDefault();onClose()}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[open,onClose,crop,busy]);
 useEffect(()=>{if(!open)return;const t=setTimeout(()=>{const p=new URLSearchParams();p.set('pageSize','100');p.set('sort','recent');if(q.trim())p.set('q',q.trim());if(kind&&kind!=='all')p.set('type',kind);
  fetch('/api/admin/media?'+p.toString(),{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(j=>{setList(j.items||[]);setErr('')}).catch(()=>{setErr('Chargement de la médiathèque impossible.');setList([])})},220);return()=>clearTimeout(t)},[q,open,kind]);
 if(!open)return null;
 const pickFile=(f?:File)=>{if(!f)return;setErr('');if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr('Format refusé (JPEG, PNG ou WebP).');return}setCrop(f)};
 const doUpload=async(file:File)=>{setBusy(true);setErr('');setProg({phase:'upload',percent:0});
  try{const u=await uploadMedia(file,creditIn.trim(),setProg);
   onPick({id:u.id,kind:u.kind||'image',path:u.path,thumb:u.thumb??null,title:'',credit:u.credit||'',altFr:'',altEn:'',width:u.width??null,height:u.height??null,folderName:null,uploaded:true});
   setPreviewFile(null);setProg(null);setBusy(false);onClose();
  }catch(x){setErr((x as Error).message||'Téléversement impossible.');setProg(null);setBusy(false);setPreviewFile(null)}};
 return(<>
  <div className="search-ov picker-ov" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy&&!crop)onClose()}}>
   <div className="picker-box" role="dialog" aria-modal="true" aria-label={title}>
    <header><h2>{title}</h2><button type="button" className="btn line" disabled={busy} onClick={onClose}>Fermer</button></header>
    <p className="note">Choisissez un fichier déjà dans la médiathèque (réutilisé tel quel, aucun nouvel envoi) ou envoyez une photo depuis votre ordinateur : un cadre de recadrage s’ouvre au format de l’emplacement, puis le serveur la nettoie en WebP sans EXIF ni GPS.</p>
    {uploadRatio&&<div className="picker-upload">
     <div className="f"><label htmlFor="pick-credit">Crédit photo de la nouvelle image (facultatif)</label><input id="pick-credit" value={creditIn} maxLength={200} disabled={busy} onChange={e=>setCreditIn(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
     <div className="acts"><label className={'btn file'+(busy?' is-busy':'')}>{busy?'Envoi en cours…':'Envoyer une photo depuis l’ordinateur'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-label="Envoyer une photo depuis l’ordinateur" onChange={e=>{pickFile(e.target.files?.[0]);e.target.value=''}}/></label></div>
     {preview&&<figure className="picker-up-prev" style={{aspectRatio:uploadRatio==='source'?undefined:uploadRatio}}><img src={preview} alt="Nouvelle photo en cours d’envoi"/></figure>}
     {prog&&<UploadBar progress={prog} label={uploadLabel||'Envoi de la photo'}/>}
    </div>}
    <div className="f"><label htmlFor="pick-q">Recherche (titre, alt, crédit)</label><input id="pick-q" type="search" autoFocus={!uploadRatio} value={q} disabled={busy} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un fichier…"/></div>
    {err&&<p className="err" role="alert">{err}</p>}
    {list===null&&<p role="status">Chargement…</p>}
    {list&&!list.length&&<p className="note">Aucun fichier ne correspond.</p>}
    <div className="picker-grid">{list&&list.map(m=><button type="button" key={m.id} className="media-card" disabled={busy} onClick={()=>{onPick(m);onClose()}} aria-label={'Choisir '+(m.title||m.credit||('fichier '+m.id))}>
     <span className="media-th">{m.kind==='image'?<img src={m.thumb||m.path} alt="" loading="lazy"/>:m.kind==='video'?<video src={m.path} muted preload="metadata"/>:<span className="label">Audio</span>}</span>
     <span className="media-meta"><strong>{m.title||m.credit||('Fichier '+m.id)}</strong><span className="label">{m.kind==='image'?`${m.width||'?'} × ${m.height||'?'} px`:(m.kind==='video'?'Ancienne vidéo (archive)':'Ancien audio')}{m.folderName?' · '+m.folderName:''}</span></span>
    </button>)}</div>
   </div>
  </div>
  {crop&&<Cropper file={crop} ratio={uploadRatio||'3/2'} allowFormats label={uploadLabel||title} onCancel={()=>setCrop(null)} onDone={({file})=>{setCrop(null);setPreviewFile(file);doUpload(file)}}/>}
 </>);
}
