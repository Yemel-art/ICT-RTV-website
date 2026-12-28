import {useEffect,useState} from 'react';
/* « Aperçu »: the admin dashboard landing tab. One request (/api/admin/overview) gives the counts (role-filtered
   on the server: an intern never receives quotes, messages or other people's drafts); every card jumps to its tab. */
import {CFG} from './Items';
type Status='pending'|'reviewed'|'completed';
type Ov={
 role:'admin'|'intern';
 quotes:{total:number;pending:number;recent:{id:number;full_name:string;service?:string;event_type:string;event_date:string;status:Status;created_at:string}[]};
 messages:{total:number;unhandled:number;recent:{id:number;name:string;subject:string;created_at:string;handled:boolean}[]};
 items:Record<string,{total:number;published:number}>;
 slots:{used:number;filled:number};
 partners:{total:number;withLogo:number};
 settings:{missing:string[]};
 pending:{id:number;type:string;slug:string;label:string;submitted_at:string|null;created_by:number|null;author:string}[];
 activity:{id:number;user_email:string|null;action:string;entity_type:string|null;entity_id:number|null;label:string|null;created_at:string}[];
};
const ST:Record<Status,string>={pending:'En attente',reviewed:'Examinée',completed:'Terminée'};
const H={'X-Requested-With':'ict-admin'};
const CATS=CFG as Record<string,{label:string}>;
const ACT:Record<string,string>={'item.created':'Contenu créé','item.revised':'Contenu modifié (révision)','item.submitted':'Contenu soumis','item.published':'Contenu publié','item.changes_requested':'Corrections demandées','item.unpublished':'Contenu dépublié','item.deleted':'Contenu supprimé','media.uploaded':'Image envoyée','media.updated':'Métadonnées modifiées','media.deleted':'Image supprimée','quote.updated':'Demande mise à jour','quote.deleted':'Demande supprimée','message.handled':'Message traité','message.reopened':'Message rouvert','account.created':'Compte créé','account.updated':'Compte modifié','account.deleted':'Compte supprimé'};
const dt=(s:string|null|undefined)=>{if(!s)return '';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
export default function Overview({onTab,role='admin'}:{onTab:(t:string)=>void;role?:'admin'|'intern'}){
 const [d,setD]=useState<Ov|null>(null),[err,setErr]=useState('');
 useEffect(()=>{fetch('/api/admin/overview',{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(setD).catch(()=>setErr('Chargement impossible. Rechargez la page.'))},[]);
 if(err)return <p className="err" role="alert">{err}</p>;
 if(!d)return <p role="status">Chargement…</p>;
 const admin=role==='admin';
 const pub=Object.values(d.items).reduce((a,x)=>a+x.published,0),tot=Object.values(d.items).reduce((a,x)=>a+x.total,0);
 const miss=d.slots.used-d.slots.filled,noLogo=d.partners.total-d.partners.withLogo;
 const todo:[string,string,string][]=[];
 if(admin){
  if(d.quotes.pending)todo.push([`${d.quotes.pending} demande${d.quotes.pending>1?'s':''} de devis en attente`,'q','Traiter']);
  if(d.pending.length)todo.push([`${d.pending.length} contenu${d.pending.length>1?'s':''} en attente de validation`,'o','Relire']);
  if(d.settings.missing.length)todo.push([`Coordonnées à compléter : ${d.settings.missing.join(', ')}`,'s','Compléter']);
  if(miss)todo.push([`${miss} emplacement${miss>1?'s':''} sans votre photo ou vidéo`,'ph','Voir']);
  if(noLogo)todo.push([`${noLogo} partenaire${noLogo>1?'s':''} sans logo (nom affiché en lettres)`,'pt','Ajouter un logo']);
 }else{
  if(d.pending.length)todo.push([`${d.pending.length} de vos contenus en attente de validation`,'o','Voir']);
  const drafts=Object.values(d.items).reduce((a,x)=>a+x.total,0)-pub;
  if(drafts>0)todo.push([`${drafts} contenu${drafts>1?'s':''} en brouillon ou à corriger`,'o','Continuer']);
 }
 return(<div className="ov">
 <p className="note">{admin?'Vue d’ensemble du site : ce qui attend votre attention, les contenus à valider, les derniers messages et l’état des contenus. Cliquez sur une carte pour ouvrir la rubrique.':'Votre espace stagiaire : vos contenus et leur avancement. La publication est faite par l’administrateur principal.'}</p>
 <div className="ov-stats">
  {admin&&<button type="button" className="ov-card" onClick={()=>onTab('q')}><span className="label">Demandes de devis</span><strong className="ov-n">{d.quotes.pending}</strong><span className="ov-sub">en attente · {d.quotes.total} au total</span></button>}
  {admin&&<button type="button" className="ov-card" onClick={()=>onTab('m')}><span className="label">Messages</span><strong className="ov-n">{d.messages.unhandled??d.messages.total}</strong><span className="ov-sub">{d.messages.unhandled?`à traiter · ${d.messages.total} au total`:`${d.messages.total} messages reçus`}</span></button>}
  <div className="ov-card"><span className="label">Contenus publiés</span><strong className="ov-n">{pub}</strong><span className="ov-sub">sur {tot} fiches · {Object.keys(d.items).length} rubriques</span></div>
  <button type="button" className="ov-card" onClick={()=>onTab('o')}><span className="label">À valider</span><strong className="ov-n">{d.pending.length}</strong><span className="ov-sub">{admin?'contenus en attente de relecture':'vos contenus en attente'}</span></button>
  {admin?<button type="button" className="ov-card" onClick={()=>onTab('ph')}><span className="label">Photos et vidéos</span><strong className="ov-n">{d.slots.filled}<span className="ov-of">/{d.slots.used}</span></strong><span className="ov-sub">emplacements avec vos médias</span></button>
   :<div className="ov-card"><span className="label">Photos et vidéos</span><strong className="ov-n">{d.slots.filled}<span className="ov-of">/{d.slots.used}</span></strong><span className="ov-sub">emplacements avec des médias</span></div>}
  {admin&&<button type="button" className="ov-card" onClick={()=>onTab('pt')}><span className="label">Partenaires</span><strong className="ov-n">{d.partners.withLogo}<span className="ov-of">/{d.partners.total}</span></strong><span className="ov-sub">avec un logo</span></button>}
 </div>
 <div className="ov-cols">
  <section className="ov-panel"><h3>À faire</h3>
   {todo.length?<ul className="ov-todo">{todo.map(([t,k,a])=><li key={t}><span>{t}</span><button type="button" className="linkbtn" onClick={()=>onTab(k)}>{a} →</button></li>)}</ul>:<p className="note">Tout est à jour, rien à traiter.</p>}
  </section>
  <section className="ov-panel"><header><h3>{admin?'À valider':'En attente de validation'}</h3></header>
   {d.pending.length?<ul className="ov-list">{d.pending.map(p=><li key={p.type+'-'+p.id}><span><strong>{p.label}</strong><span className="ov-sub"> · {CATS[p.type]?.label||p.type} · {p.author} · {dt(p.submitted_at)}</span></span><button type="button" className="linkbtn" onClick={()=>onTab(p.type)}>Ouvrir →</button></li>)}</ul>:<p className="note">{admin?'Aucun contenu en attente de validation.':'Aucun de vos contenus en attente.'}</p>}
  </section>
  {admin&&<section className="ov-panel"><header><h3>Dernières demandes de devis</h3>{d.quotes.total>0&&<button type="button" className="linkbtn" onClick={()=>onTab('q')}>Tout voir</button>}</header>
   {d.quotes.recent.length?<ul className="ov-list">{d.quotes.recent.map(q=><li key={q.id}><span><strong>{q.full_name}</strong><span className="ov-sub"> · {q.service||q.event_type} · {q.event_date||q.created_at.slice(0,10)}</span></span><span className={'tag '+q.status}>{ST[q.status]}</span></li>)}</ul>:<p className="note">Aucune demande pour le moment.</p>}
  </section>}
  {admin&&<section className="ov-panel"><header><h3>Derniers messages</h3>{d.messages.total>0&&<button type="button" className="linkbtn" onClick={()=>onTab('m')}>Tout voir</button>}</header>
   {d.messages.recent.length?<ul className="ov-list">{d.messages.recent.map(m=><li key={m.id}><span><strong>{m.subject}</strong><span className="ov-sub"> · {m.name}</span></span><span className={'tag '+(m.handled?'completed':'pending')}>{m.handled?'Traité':'À traiter'}</span></li>)}</ul>:<p className="note">Aucun message pour le moment.</p>}
  </section>}
  <section className="ov-panel"><header><h3>Activité récente</h3></header>
   {d.activity.length?<ul className="ov-list">{d.activity.map(a=><li key={a.id}><span><strong>{a.label||ACT[a.action]||a.action}</strong><span className="ov-sub"> · {ACT[a.action]||a.action}{a.user_email?' · '+a.user_email.split('@')[0]:''}</span></span><span className="ov-sub">{dt(a.created_at)}</span></li>)}</ul>:<p className="note">Aucune activité pour le moment.</p>}
  </section>
  <section className="ov-panel"><h3>Contenus par rubrique</h3>
   <ul className="ov-list">{Object.entries(d.items).map(([k,x])=><li key={k}><button type="button" className="linkbtn ov-link" onClick={()=>onTab(k)}>{CATS[k]?.label||k}</button><span className="ov-sub">{x.published} publié{x.published>1?'s':''} / {x.total}</span></li>)}</ul>
  </section>
 </div>
 </div>)}
