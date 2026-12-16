import {useEffect,useState} from 'react';
const F:[string,string,string?][]=[['site_name','Nom du site (ICT.RTV ou ICT-U.RTV, à confirmer)'],['email','E-mail officiel'],['phone','Téléphone'],['whatsapp','WhatsApp (avec indicatif pays)'],['facebook','Facebook (adresse complète https://…)'],['instagram','Instagram (adresse complète https://…)'],['youtube','YouTube (adresse complète https://…)'],['tiktok','TikTok (adresse complète https://…)'],['notify_email','E-mail de notification des devis (privé, non affiché)']];
const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
export default function Settings(){const [v,setV]=useState<Record<string,string>>({}),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
useEffect(()=>{fetch('/api/admin/settings',{headers:H}).then(r=>r.json()).then(setV).catch(()=>setErr('Chargement impossible.'))},[]);
const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setMsg('');setErr('');
const body=Object.fromEntries(F.map(([k])=>[k,v[k]||'']));
try{const r=await fetch('/api/admin/settings',{method:'PUT',headers:H,body:JSON.stringify(body)});
if(r.ok)setMsg('Enregistré.');else{const k=(await r.json()).error;setErr('Valeur invalide : '+(F.find(f=>f[0]===k)?.[1]||k))}}catch{setErr('Enregistrement impossible.')}setBusy(false)};
return(<form className="form edit" onSubmit={save}><h2>Coordonnées et paramètres</h2><p className="note">Seuls les champs remplis s’affichent sur la page Contact. Aucun lien n’est inventé.</p>
{F.map(([k,l])=>(<div className="f" key={k}><label htmlFor={'s-'+k}>{l}</label><input id={'s-'+k} value={v[k]||''} onChange={e=>setV({...v,[k]:e.target.value})}/></div>))}
{err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="ok" role="status">{msg}</p>}<button className="block btn" disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button></form>)}
