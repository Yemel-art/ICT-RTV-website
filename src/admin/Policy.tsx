import {useEffect,useState} from 'react';
const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
export default function Policy(){const [fr,setFr]=useState(''),[en,setEn]=useState(''),[published,setPublished]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
useEffect(()=>{fetch('/api/admin/editorial-policy',{headers:H}).then(r=>r.json()).then(v=>{setFr(v.fr||'');setEn(v.en||'');setPublished(!!v.published);setLoaded(true)}).catch(()=>setErr('Chargement impossible.'))},[]);
const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setMsg('');setErr('');
 try{const r=await fetch('/api/admin/editorial-policy',{method:'PUT',headers:H,body:JSON.stringify({fr,en,published})});
  if(r.ok)setMsg(published&&(fr.trim()||en.trim())?'Enregistré. La page est publiée.':'Enregistré. La page reste non publiée (aucun lien, absente du sitemap).');
  else{const j=await r.json().catch(()=>({}));setErr(j.error==='empty'?'Ajoutez du texte avant de publier la page.':'Enregistrement impossible.')}}catch{setErr('Enregistrement impossible.')}setBusy(false)};
return(<form className="form edit" onSubmit={save}><h2>Politique éditoriale</h2>
<p className="note">Page brouillon : tant que la case « Publier la page » n’est pas cochée ou que le texte est vide, la page renvoie 404 et n’apparaît ni dans le menu, ni dans le pied de page, ni dans le sitemap.</p>
<div className="f"><label htmlFor="pol-fr">Texte français</label><textarea id="pol-fr" rows={14} value={fr} onChange={e=>setFr(e.target.value)}/></div>
<div className="f"><label htmlFor="pol-en">English text</label><textarea id="pol-en" rows={14} value={en} onChange={e=>setEn(e.target.value)}/></div>
<label className="chk"><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/>Publier la page (uniquement si le texte est fourni)</label>
{err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="ok" role="status">{msg}</p>}
<button className="block btn" disabled={busy||!loaded}>{busy?'Enregistrement…':'Enregistrer'}</button></form>)}
