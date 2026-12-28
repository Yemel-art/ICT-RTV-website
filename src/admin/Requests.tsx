/* Demandes (lot 1): devis et messages regroupés sous une seule entrée, réservés à l'administrateur principal.
   Reprend les actions existantes (statut, traitement, suppression ; messages marqués traités). */
import {useCallback,useEffect,useState} from 'react';
type Status='pending'|'reviewed'|'completed';
type Q={id:number;full_name:string;phone:string;email:string;event_type:string;event_date:string;location:string;services:string[];service?:string;budget?:string;contact_method?:string;message:string;status:Status;created_at:string};
type M={id:number;name:string;email:string;subject:string;message:string;created_at:string;handled_at?:string|null};
const ST:Record<Status,string>={pending:'En attente',reviewed:'Examinée',completed:'Terminée'};
const WAYS:Record<string,string>={email:'E-mail',phone:'Appel téléphonique',whatsapp:'WhatsApp'};
const H={'X-Requested-With':'ict-admin'};
const api=async(u:string,m='GET',b?:object)=>{const r=await fetch(u,{method:m,headers:{...(b?{'Content-Type':'application/json'}:{}),...H},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(String(r.status));return j};
export default function Requests({onOut,sub:subInit,target}:{onOut:()=>void;sub?:'quotes'|'messages';target?:{sub:string;stamp:number}|null}){
 const [sub,setSub]=useState<'quotes'|'messages'>(subInit||'quotes'),[qs,setQs]=useState<Q[]>([]),[ms,setMs]=useState<M[]>([]),[flt,setFlt]=useState<'all'|Status>('all'),[del,setDel]=useState<string|null>(null),[err,setErr]=useState(''),[delM,setDelM]=useState<number|null>(null);
 useEffect(()=>{if(target)setSub(target.sub==='messages'?'messages':'quotes')},[target?.stamp]);
 const load=useCallback(async()=>{try{setQs(await api('/api/admin/quotes'));setMs(await api('/api/admin/messages'));setErr('')}catch(x){if((x as Error).message==='401')onOut();else setErr('Chargement impossible. Réessayez.')}},[onOut]);
 useEffect(()=>{load()},[load]);
 const act=async(f:()=>Promise<unknown>)=>{try{await f();setDel(null);setDelM(null);await load()}catch{setErr('Action impossible. Réessayez.')}};
 const shown=qs.filter(q=>flt==='all'||q.status===flt),pending=qs.filter(q=>q.status==='pending').length,unhandled=ms.filter(m=>!m.handled_at).length;
 return(<div className="requests">
 <header className="page-head"><div><p className="label">Pilotage</p><h1>Demandes</h1><p className="note">Devis et messages reçus depuis le site. Réservé à l’administrateur principal.</p></div></header>
 <div className="tabs" role="tablist" aria-label="Type de demande"><button role="tab" aria-selected={sub==='quotes'} aria-pressed={sub==='quotes'} onClick={()=>setSub('quotes')}>Devis ({qs.length}{pending?` · ${pending} en attente`:''})</button><button role="tab" aria-selected={sub==='messages'} aria-pressed={sub==='messages'} onClick={()=>setSub('messages')}>Messages ({ms.length}{unhandled?` · ${unhandled} à traiter`:''})</button></div>
 {err&&<p className="err" role="alert">{err}</p>}
 {sub==='quotes'&&<><div className="red-filters"><div className="f"><label htmlFor="q-flt">Filtrer par statut</label><select id="q-flt" value={flt} onChange={e=>setFlt(e.target.value as 'all'|Status)}><option value="all">Tous</option>{(Object.keys(ST) as Status[]).map(s=><option key={s} value={s}>{ST[s]}</option>)}</select></div></div>
 {!shown.length&&<p className="note">Aucune demande pour le moment.</p>}
 {shown.map(q=>(<details key={q.id} className="row"><summary><strong>{q.full_name}</strong> · {q.service||q.event_type} · {q.event_date||q.created_at.slice(0,10)} <span className={'tag '+q.status}>{ST[q.status]}</span></summary>
 <dl className="det"><div><dt>Téléphone</dt><dd>{q.phone}</dd></div><div><dt>E-mail</dt><dd>{q.email||'—'}</dd></div>
 {q.service&&<div><dt>Service</dt><dd>{q.service}</dd></div>}{q.budget&&<div><dt>Budget</dt><dd>{q.budget}</dd></div>}{q.contact_method&&<div><dt>Contact préféré</dt><dd>{WAYS[q.contact_method]||q.contact_method}</dd></div>}
 {q.event_type&&<div><dt>Type d’événement</dt><dd>{q.event_type}</dd></div>}{q.event_date&&<div><dt>Date</dt><dd>{q.event_date}</dd></div>}{q.location&&<div><dt>Lieu</dt><dd>{q.location}</dd></div>}
 {!!q.services?.length&&<div><dt>Services</dt><dd>{q.services.join(', ')}</dd></div>}<div><dt>Description</dt><dd>{q.message||'—'}</dd></div><div><dt>Reçue le</dt><dd>{q.created_at}</dd></div></dl>
 <div className="acts"><label>Statut <select value={q.status} onChange={e=>act(()=>api('/api/admin/quotes/'+q.id,'PATCH',{status:e.target.value}))}>{(Object.keys(ST) as Status[]).map(s=><option key={s} value={s}>{ST[s]}</option>)}</select></label>
 {del==='q'+q.id?<><button className="btn line" onClick={()=>act(()=>api('/api/admin/quotes/'+q.id,'DELETE'))}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDel(null)}>Annuler</button></>:<button className="btn line" onClick={()=>setDel('q'+q.id)}>Supprimer</button>}</div></details>))}</>}
 {sub==='messages'&&<>{!ms.length&&<p className="note">Aucun message pour le moment.</p>}{ms.map(m=>(<details key={m.id} className="row"><summary><strong>{m.subject}</strong> · {m.name} · {m.created_at} <span className={'tag '+(m.handled_at?'completed':'pending')}>{m.handled_at?'Traité':'À traiter'}</span></summary><p><a href={'mailto:'+m.email}>{m.email}</a></p><p>{m.message}</p>
 <div className="acts"><button className="btn line" onClick={()=>act(()=>api('/api/admin/messages/'+m.id,'PATCH',{handled:!m.handled_at}))}>{m.handled_at?'Rouvrir':'Marquer comme traité'}</button>
 {delM===m.id?<><button className="btn line" onClick={()=>act(()=>api('/api/admin/messages/'+m.id,'DELETE'))}>Confirmer</button><button className="btn line" onClick={()=>setDelM(null)}>Annuler</button></>:<button className="btn line" onClick={()=>setDelM(m.id)}>Supprimer</button>}</div></details>))}</>}
 </div>)}
