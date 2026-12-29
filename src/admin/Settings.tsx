import {useEffect,useState} from 'react';
const F:[string,string,string?][]=[['site_name','Nom du site (ICT.RTV ou ICT-U.RTV, à confirmer)'],['email','E-mail officiel'],['phone','Téléphone'],['whatsapp','WhatsApp (avec indicatif pays)'],['facebook','Facebook (adresse complète https://.)'],['instagram','Instagram (adresse complète https://.)'],['youtube','YouTube (adresse complète https://.)'],['tiktok','TikTok (adresse complète https://.)'],['notify_email','E-mail de notification des devis et messages (privé, non affiché)']];
const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
export default function Settings(){const [v,setV]=useState<Record<string,string>>({}),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
const [testing,setTesting]=useState(false),[testMsg,setTestMsg]=useState(''),[testErr,setTestErr]=useState('');
useEffect(()=>{fetch('/api/admin/settings',{headers:H}).then(r=>r.json()).then(setV).catch(()=>setErr('Chargement impossible.'))},[]);
const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setMsg('');setErr('');
const body=Object.fromEntries(F.map(([k])=>[k,v[k]||'']));
try{const r=await fetch('/api/admin/settings',{method:'PUT',headers:H,body:JSON.stringify(body)});
if(r.ok)setMsg('Enregistré.');else{const k=(await r.json()).error;setErr('Valeur invalide : '+(F.find(f=>f[0]===k)?.[1]||k))}}catch{setErr('Enregistrement impossible.')}setBusy(false)};
const test=async()=>{setTesting(true);setTestMsg('');setTestErr('');
try{const r=await fetch('/api/admin/notify-test',{method:'POST',headers:H});const j=await r.json().catch(()=>({}));
if(r.ok)setTestMsg('E-mail de test envoyé à '+(j.to||'l’adresse configurée')+'.');else setTestErr(j.message||'Envoi impossible : vérifiez les variables SMTP_HOST, SMTP_USER et SMTP_PASS.')}
catch{setTestErr('Envoi impossible.')}setTesting(false)};
return(<form className="form edit" onSubmit={save}><h2>Coordonnées et paramètres</h2><p className="note">Seuls les champs remplis s'affichent sur la page Contact. Aucun lien n'est inventé.</p>
{F.map(([k,l])=>(<div className="f" key={k}><label htmlFor={'s-'+k}>{l}</label><input id={'s-'+k} value={v[k]||''} onChange={e=>setV({...v,[k]:e.target.value})}/></div>))}
<div className="f"><label>Notifications automatiques</label>
<p className="note">Chaque nouveau devis ou message de contact est enregistré dans <strong>Demandes</strong> et peut aussi être envoyé automatiquement par e-mail (SMTP) et/ou WhatsApp (CallMeBot). L’adresse e-mail destinataire est le champ « E-mail de notification » ci-dessus (ou la variable <code>NOTIFY_TO</code>). Les identifiants SMTP se règlent dans les variables d’environnement du serveur : <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_SECURE</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>. WhatsApp (facultatif) : <code>CALLMEBOT_PHONE</code> et <code>CALLMEBOT_APIKEY</code>.</p>
<button type="button" className="btn line" disabled={testing} onClick={test}>{testing?'Envoi du test…':'Envoyer un e-mail de test'}</button>
{testErr&&<p className="err" role="alert">{testErr}</p>}{testMsg&&<p className="ok" role="status">{testMsg}</p>}</div>
{err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="ok" role="status">{msg}</p>}<button className="block btn" disabled={busy}>{busy?'Enregistrement.':'Enregistrer'}</button></form>)}