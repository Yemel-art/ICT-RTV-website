import {useEffect,useState} from 'react';import {CATS,PKGS,DEFAULTS} from '../data/services';
const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
export default function Prices(){const [v,setV]=useState<Record<string,string[]>>(()=>Object.fromEntries(CATS.map(c=>[c.id,DEFAULTS[c.id].map(String)]))),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
useEffect(()=>{fetch('/api/prices').then(r=>r.json()).then((s:Record<string,number[]>)=>setV(Object.fromEntries(CATS.map(c=>[c.id,(s[c.id]||DEFAULTS[c.id]).map(String)])))).catch(()=>setErr('Chargement impossible.'))},[]);
const save=async(e:React.FormEvent)=>{e.preventDefault();setMsg('');setErr('');
const body:Record<string,number[]>={};for(const c of CATS){const a=v[c.id].map(x=>x.trim()===''?NaN:Number(x));
 if(a.some(n=>!Number.isInteger(n)||n<0||n>10000000)){setErr(`Prix invalide dans « ${c.fr} » : entiers en FCFA, entre 0 et 10 000 000.`);return}body[c.id]=a}
setBusy(true);try{const r=await fetch('/api/admin/prices',{method:'PUT',headers:H,body:JSON.stringify(body)});r.ok?setMsg('Prix enregistrés. Le site public est à jour.'):setErr('Enregistrement refusé.')}catch{setErr('Enregistrement impossible.')}setBusy(false)};
return(<form className="form edit" onSubmit={save}><h2>Tarifs des services médias</h2><p className="note">Prix de départ, en FCFA (montant complet, par exemple 80000). Les services « prix à négocier » ne sont pas concernés.</p>
{CATS.map(c=>(<fieldset key={c.id}><legend>{c.fr}</legend>{PKGS.fr.map((n,i)=>(<div className="f" key={i}><label htmlFor={`p-${c.id}-${i}`}>{n}</label>
<input id={`p-${c.id}-${i}`} inputMode="numeric" value={v[c.id][i]} onChange={e=>setV({...v,[c.id]:v[c.id].map((x,j)=>j===i?e.target.value:x)})}/></div>))}</fieldset>))}
{err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="ok" role="status">{msg}</p>}<button className="block btn" disabled={busy}>{busy?'Enregistrement…':'Enregistrer les prix'}</button></form>)}
