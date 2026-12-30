import {useEffect,useState} from 'react';import Cropper from './Cropper';import {uploadMedia,UploadBar} from './upload';import type {UploadProgress} from './upload';
/* « Partenaires »: the partners & collaborators strip on the home page (name + optional logo, in display order).
   Each one shows its logo when it has one, else its name as a wordmark. Chosen/replaced logos open in the cropper first
   (3:1 landscape frame, rotation/mirror, transparency kept as PNG); existing logos can be re-cropped. The local preview
   and upload progress bar appear at once while the server cleans the image. Nothing changes on the site until « Enregistrer ». */
type Row={name:string;mediaId:number|null;path:string|null;thumb?:string|null;up?:boolean;local?:string;prog?:UploadProgress|null};
const H={'X-Requested-With':'ict-admin'};
const key=(l:Row[])=>JSON.stringify(l.map(r=>[r.name,r.mediaId]));
export default function Partners(){
 const [list,setList]=useState<Row[]>([]),[saved,setSaved]=useState('[]'),[err,setErr]=useState(''),[ok,setOk]=useState(''),[saving,setSaving]=useState(false),[crop,setCrop]=useState<{i:number;file:File}|null>(null);
 const load=()=>fetch('/api/admin/partners',{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then((a:{name:string;media:{id:number;path:string;thumb?:string|null}|null}[])=>{
  const n:Row[]=a.map(p=>({name:p.name,mediaId:p.media?.id??null,path:p.media?.path??null,thumb:p.media?.thumb??null}));setList(n);setSaved(key(n))}).catch(()=>setErr('Chargement impossible. Rechargez la page.'));
 useEffect(()=>{load()},[]);
 const busy=list.some(r=>r.up),dirty=key(list)!==saved;
 const upd=(i:number,p:Partial<Row>)=>setList(l=>l.map((r,k)=>k===i?{...r,...p}:r));
 const swap=(i:number,j:number)=>setList(l=>{const n=[...l];[n[i],n[j]]=[n[j],n[i]];return n});
 const pick=(i:number,f?:File)=>{if(!f)return;setErr('');setOk('');
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr('Format refusé (PNG, WebP ou JPEG).');return}
  setCrop({i,file:f})};
 const recrop=async(i:number)=>{const p=list[i];if(!p?.path)return;setErr('');setOk('');upd(i,{up:true,prog:null});
  try{const r=await fetch(p.path);if(!r.ok)throw new Error();const b=await r.blob();const t=/^image\/(jpeg|png|webp)$/.test(b.type)?b.type:'image/png';
   setCrop({i,file:new File([b],'logo.'+(t==='image/jpeg'?'jpg':t==='image/webp'?'webp':'png'),{type:t})});upd(i,{up:false});
  }catch{setErr('Lecture du logo impossible. Choisissez à nouveau le fichier.');upd(i,{up:false})}};
 const upload=async(i:number,f?:File)=>{if(!f)return;setErr('');setOk('');
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr('Format refusé (PNG, WebP ou JPEG).');return}
  const local=URL.createObjectURL(f);upd(i,{up:true,local,prog:{phase:'upload',percent:0}});
  try{const md=await uploadMedia(f,'',p=>upd(i,{prog:p}));
   if(md.kind!=='image')throw new Error('Une image est attendue.');
   upd(i,{mediaId:md.id,path:md.path,thumb:md.thumb??null,up:false,local:undefined,prog:null});URL.revokeObjectURL(local);
  }catch(x){setErr((x as Error).message);upd(i,{up:false,local:undefined,prog:null});URL.revokeObjectURL(local)}};
 const save=async()=>{if(list.some(r=>!r.name.trim())){setErr('Chaque partenaire doit avoir un nom (il s’affiche quand il n’y a pas de logo).');return}
  setSaving(true);setErr('');setOk('');
  try{const r=await fetch('/api/admin/partners',{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({partners:list.map(x=>({name:x.name.trim(),mediaId:x.mediaId}))})});
   if(!r.ok)throw new Error();await load();setOk('Enregistré. C’est en ligne.');
  }catch{setErr('Enregistrement impossible. Réessayez.')}setSaving(false)};
 return(<div className="partners-adm"><h2>Partenaires</h2>
 <p className="note">Ces partenaires et collaborateurs défilent sur l’accueil, dans la section « ICT.RTV en bref ». Chacun s’affiche avec son logo s’il en a un, sinon avec son nom en lettres capitales. Les modifications ne sont en ligne qu’après « Enregistrer ».</p>
 <p className="note">Logo : PNG (fond transparent conseillé), WebP ou JPEG, format paysage 3:1 (par exemple 900 × 300 px). Un cadre de recadrage s’ouvre avant l’envoi : glissez, zoomez, pivotez ou inversez le logo, le fond transparent est conservé. La photo s’affiche immédiatement pendant l’envoi. Le bandeau est sur fond sombre : préférez un logo clair ou coloré.</p>
 {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}
 {list.length===0&&<p className="note">Aucun partenaire : la ligne des partenaires n’apparaît pas sur l’accueil. « + Ajouter un partenaire » pour en remettre un.</p>}
 <div className="pt-list">
 {list.map((p,i)=>(<article className="pt-row" key={i}>
  <div className="pt-logo">{p.local||p.path?<img src={p.local||p.thumb||p.path||undefined} alt="" aria-hidden="true" decoding="async"/>:<span aria-hidden="true">{p.name||'Nom'}</span>}</div>
  <div className="pt-fields">
   <div className="f"><label htmlFor={'pt-n-'+i}>Nom du partenaire</label><input id={'pt-n-'+i} value={p.name} maxLength={80} onChange={e=>upd(i,{name:e.target.value})} placeholder="Nom affiché si aucun logo"/></div>
   <div className="acts">
    <label className="btn file">{p.mediaId?'Remplacer le logo…':'Choisir un logo…'}<input type="file" accept="image/png,image/webp,image/jpeg" disabled={busy} onChange={e=>{pick(i,e.target.files?.[0]);e.target.value=''}}/></label>
    {p.mediaId&&<button type="button" className="btn line" disabled={busy} onClick={()=>recrop(i)}>Recadrer le logo</button>}
    {p.mediaId&&<button type="button" className="btn line" disabled={busy} onClick={()=>upd(i,{mediaId:null,path:null,thumb:null,local:undefined})}>Retirer le logo</button>}
    <button type="button" className="btn line" disabled={busy||i===0} onClick={()=>swap(i,i-1)} aria-label={'Monter '+(p.name||'ce partenaire')}>↑</button>
    <button type="button" className="btn line" disabled={busy||i===list.length-1} onClick={()=>swap(i,i+1)} aria-label={'Descendre '+(p.name||'ce partenaire')}>↓</button>
    <button type="button" className="btn line" disabled={busy} onClick={()=>{setErr('');setList(l=>l.filter((_,k)=>k!==i))}}>Supprimer</button>
   </div>
   {p.prog&&<UploadBar progress={p.prog} label="Envoi du logo"/>}
   {p.up&&!p.prog&&<p className="note" role="status">Lecture du logo…</p>}
  </div>
 </article>))}
 </div>
 <div className="acts pt-save">
  <button type="button" className="btn line" disabled={busy||list.length>=24} onClick={()=>{setErr('');setOk('');setList(l=>[...l,{name:'',mediaId:null,path:null,thumb:null}])}}>+ Ajouter un partenaire</button>
  <button type="button" className="btn" disabled={busy||saving||!dirty} onClick={save}>{saving?'Enregistrement…':'Enregistrer'}</button>
  {dirty&&!saving&&<span className="note">Modifications non enregistrées.</span>}
 </div>
 {crop&&<Cropper file={crop.file} ratio="3/1" variant="logo" label={list[crop.i]?.name||'Partenaire'} onCancel={()=>setCrop(null)} onDone={r=>{const i=crop.i;setCrop(null);upload(i,r.file)}}/>}
 </div>)}