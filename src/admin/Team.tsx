/* Équipe (v1.5) : annuaire, pôles, fonction et compte Discord de chaque membre.
   Chaque membre modifie son propre profil ; la direction peut modifier celui de tous les membres.
   Les droits (rôle admin ou membre) restent gérés dans « Mon compte » / Comptes. */
import {useCallback,useEffect,useMemo,useState} from 'react';
import {call,errMsg,POLES,type Member,type Pole} from './teamShared';

type Me={id:number;email:string;displayName:string;role:'admin'|'intern'};

export default function Team({me}:{me:Me|null}){
 const [list,setList]=useState<Member[]>([]),[loading,setLoading]=useState(true),[err,setErr]=useState(''),[toast,setToast]=useState('');
 const [editId,setEditId]=useState<number|null>(null);
 const flash=(m:string)=>{setToast(m);window.setTimeout(()=>setToast(''),2600)};
 const load=useCallback(async()=>{try{setList(await call<Member[]>('/api/admin/team'))}catch(x){setErr(errMsg(x))}finally{setLoading(false)}},[]);
 useEffect(()=>{load()},[load]);
 const mine=useMemo(()=>list.find(m=>m.id===me?.id)||null,[list,me?.id]);
 const groups=useMemo(()=>{
  const order:(Pole|'none')[]=['direction','redaction','production','design','communication','none'];
  const out:{key:Pole|'none';label:string;members:Member[]}[]=[];
  for(const k of order){const members=list.filter(m=>(m.pole||'none')===k);if(members.length)out.push({key:k,label:k==='none'?'Sans pôle':POLES[k],members})}
  return out;
 },[list]);
 const update=async(id:number,body:Record<string,unknown>,self:boolean)=>{
  setErr('');
  try{const r=await call<Member>((self?'/api/admin/team/me':'/api/admin/team/'+id),'PATCH',body);setList(l=>l.map(m=>m.id===r.id?r:m));if(self)flash('Profil enregistré.');else{setEditId(null);flash('Fiche mise à jour.')}}
  catch(x){setErr(errMsg(x))}
 };
 return(<div className="team-page">
 <header className="page-head"><div><p className="label">Espace de travail</p><h1>Équipe</h1><p className="note">Annuaire, pôles et comptes Discord. Le rôle « administrateur principal » correspond à la direction ; « membre » reprend le rôle stagiaire existant (rédaction et envoi à validation).</p></div></header>
 {toast&&<p className="okmsg" role="status">{toast}</p>}
 {err&&<p className="err" role="alert">{err}</p>}
 {mine&&<ProfileCard m={mine} self onSave={b=>update(mine.id,b,true)} title="Mon profil"/>}
 {loading?<p role="status">Chargement…</p>:
  groups.length===0?<p className="note">Aucun membre.</p>:
  groups.map(g=><section key={g.key} className="tm-group" aria-labelledby={'tm-g-'+g.key}>
   <h2 id={'tm-g-'+g.key}>{g.label} <span className="note">{g.members.length} membre{g.members.length>1?'s':''}</span></h2>
   <ul className="tm-list">{g.members.map(m=>editId===m.id?<li key={m.id}><ProfileCard m={m} onSave={b=>update(m.id,b,false)} onCancel={()=>setEditId(null)} title={m.displayName}/></li>:<li key={m.id}>
    <div className="tm-who"><span className="avatar" aria-hidden="true">{String(m.displayName||m.email).slice(0,1).toUpperCase()}</span><div><strong>{m.displayName}{m.id===me?.id&&<span className="tag">vous</span>}</strong><span className="note">{m.jobTitle||m.email}</span></div></div>
    <div className="tm-role"><span className={'tag '+(m.role==='admin'?'completed':'pending')}>{m.role==='admin'?'Direction':'Membre'}</span>{m.pole&&<span className="tag">{POLES[m.pole]}</span>}{m.discordUsername&&<span className="tag">Discord · {m.discordUsername}</span>}</div>
    {me?.role==='admin'&&m.id!==me?.id&&<div className="acts tm-acts"><button type="button" className="btn line" onClick={()=>setEditId(m.id)}>Modifier</button></div>}
   </li>)}</ul>
  </section>)}
 </div>);
}

function ProfileCard({m,self,onSave,onCancel,title}:{m:Member;self?:boolean;onSave:(b:Record<string,unknown>)=>Promise<void>|void;onCancel?:()=>void;title:string}){
 const [pole,setPole]=useState<Pole|''>(m.pole||''),[job,setJob]=useState(m.jobTitle||''),[du,setDu]=useState(m.discordUsername||''),[di,setDi]=useState(m.discordUserId||''),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setErr('');setBusy(true);try{await onSave({pole:pole||null,jobTitle:job,discordUsername:du,discordUserId:di})}catch(x){setErr(errMsg(x))}finally{setBusy(false)}};
 return(<section className={'acc-card tm-card'+(self?' is-self':'')}>
  <header><h3>{title}</h3>{self&&<span className="note">{m.email}</span>}</header>
  <form className="form" onSubmit={submit}>
   <div className="tk-form-grid">
    <div className="f"><label htmlFor={'tm-pole-'+(self?'me':m.id)}>Pôle</label><select id={'tm-pole-'+(self?'me':m.id)} value={pole} onChange={e=>setPole(e.target.value as Pole|'')}><option value="">Sans pôle</option>{(Object.keys(POLES) as Pole[]).map(p=><option key={p} value={p}>{POLES[p]}</option>)}</select></div>
    <div className="f"><label htmlFor={'tm-job-'+(self?'me':m.id)}>Fonction</label><input id={'tm-job-'+(self?'me':m.id)} maxLength={80} value={job} onChange={e=>setJob(e.target.value)} placeholder="ex. Journaliste, Monteur, Graphiste"/></div>
    <div className="f"><label htmlFor={'tm-du-'+(self?'me':m.id)}>Pseudo Discord</label><input id={'tm-du-'+(self?'me':m.id)} maxLength={80} value={du} onChange={e=>setDu(e.target.value)} placeholder="ex. jonathan.tv"/></div>
    <div className="f"><label htmlFor={'tm-di-'+(self?'me':m.id)}>Identifiant Discord (optionnel)</label><input id={'tm-di-'+(self?'me':m.id)} inputMode="numeric" maxLength={30} value={di} onChange={e=>setDi(e.target.value)} placeholder="Nombre (mode développeur)" aria-describedby={'tm-di-h-'+(self?'me':m.id)}/><span className="note" id={'tm-di-h-'+(self?'me':m.id)}>Discord → Paramètres → Avancé → Mode développeur, puis clic droit sur votre profil → Copier l’identifiant. Sert aux mentions et au futur bot.</span></div>
   </div>
   {err&&<p className="err" role="alert">{err}</p>}
   <div className="acts"><button className="btn" disabled={busy}>{busy?'Enregistrement…':self?'Enregistrer mon profil':'Enregistrer'}</button>{onCancel&&<button type="button" className="btn line" onClick={onCancel}>Annuler</button>}</div>
  </form>
 </section>);
}
