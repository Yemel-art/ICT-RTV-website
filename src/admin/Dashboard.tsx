/* Tableau de bord (lot 1): centred on actions — what needs doing now, drafts, requests, empty photo slots,
   media to classify and recent activity. Every number comes from GET /api/admin/overview (role-filtered server-side). */
import {useEffect,useState} from 'react';import {CFG} from './Items';import {PRESENCE_STATUS,type PresenceStatus} from './presenceShared';
type Status='pending'|'reviewed'|'completed';
type Ov={
 role:'admin'|'intern';
 quotes:{total:number;pending:number;recent:{id:number;full_name:string;service?:string;event_type:string;event_date:string;status:Status;created_at:string}[]};
 messages:{total:number;unhandled:number;recent:{id:number;name:string;subject:string;created_at:string;handled:boolean}[]};
 items:Record<string,{total:number;published:number}>;
 slots:{used:number;filled:number};slotsByPage:{key:string;label:string;total:number;filled:number}[];
 partners:{total:number;withLogo:number};settings:{missing:string[]};
 pending:{id:number;type:string;slug:string;label:string;submitted_at:string|null;created_by:number|null;author:string}[];
 activity:{id:number;user_email:string|null;action:string;entity_type:string|null;entity_id:number|null;label:string|null;created_at:string}[];
 drafts:{id:number;type:string;slug:string;status:string;label:string;updated_at:string|null}[];
 media:{total:number;missingAlt:number;uncleaned:number};
 news:{featured:number;photo:number;views:number;top:{id:number;slug:string;label:string;views:number}[]};
 tasks:{open:number;list:{id:number;title:string;status:string;priority:string;dueDate:string|null;overdue:boolean}[]};
 projects:{active:number};
 presence:{todayStatus:PresenceStatus;todayPoints:number;activeDays30:number;currentStreak:number};
 teamPresence:{activeToday:number;totalMembers:number;activeUsers:{id:number;displayName:string}[]};
};
const TST:Record<string,string>={todo:'À faire',doing:'En cours',review:'À relire',done:'Terminé'};
const H={'X-Requested-With':'ict-admin'};
const ST:Record<Status,string>={pending:'En attente',reviewed:'Examinée',completed:'Terminée'};
const CATS=CFG as Record<string,{label:string}>;
const ACT:Record<string,string>={'item.created':'Contenu créé','item.revised':'Contenu modifié (révision)','item.submitted':'Contenu soumis','item.published':'Contenu publié','item.changes_requested':'Corrections demandées','item.unpublished':'Contenu dépublié','item.deleted':'Contenu supprimé','media.uploaded':'Image envoyée','media.updated':'Métadonnées modifiées','media.deleted':'Image supprimée','quote.updated':'Demande mise à jour','quote.deleted':'Demande supprimée','message.handled':'Message traité','message.reopened':'Message rouvert','account.created':'Compte créé','account.updated':'Compte modifié','account.deleted':'Compte supprimé','item.updated':'Contenu modifié','project.created':'Projet créé','project.updated':'Projet modifié','project.archived':'Projet archivé','project.restored':'Projet restauré','project.deleted':'Projet supprimé','task.created':'Tâche créée','task.updated':'Tâche modifiée','task.status':'Statut de tâche','task.completed':'Tâche terminée','task.deleted':'Tâche supprimée','task.comment':'Commentaire de tâche','profile.updated':'Profil mis à jour','activity.declared':'Activité déclarée','activity.deleted':'Activité déclarée supprimée','contributions.recomputed':'Présence recalculée'};
const dt=(s:string|null|undefined)=>{if(!s)return '';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
const STATUS_LABEL:Record<string,string>={draft:'Brouillon',pending:'À valider',changes:'À corriger',published:'Publié'};
export default function Dashboard({me,onTab}:{me:{displayName:string;role:'admin'|'intern'}|null;onTab:(t:string)=>void}){
 const [d,setD]=useState<Ov|null>(null),[err,setErr]=useState('');
 useEffect(()=>{fetch('/api/admin/overview',{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(setD).catch(()=>setErr('Chargement impossible. Rechargez la page.'))},[]);
 if(err)return <p className="err" role="alert">{err}</p>;
 if(!d)return <p role="status">Chargement…</p>;
 const admin=d.role==='admin',missing=d.slots.used-d.slots.filled,pct=d.slots.used?Math.round(d.slots.filled/d.slots.used*100):0;
 const today=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const firstName=String(me?.displayName||'').split(' ')[0]||'';
 return(<div className="dash">
 <header className="dash-head"><p className="label">{today}</p><h1>Bonjour {firstName||'à vous'}.</h1>
  <p className="lead">{admin?<>Voici ce qui attend une action de votre part : <strong>{d.pending.length}</strong> contenu{d.pending.length>1?'s':''} à valider, <strong>{d.quotes.pending}</strong> demande{d.quotes.pending>1?'s':''} de devis en attente et <strong>{missing}</strong> emplacement{missing>1?'s':''} sans photo.</>:`Vos contenus et leur avancement : ${d.pending.length} en attente de validation, ${d.drafts.length} brouillon${d.drafts.length>1?'s':''} récent${d.drafts.length>1?'s':''}. La publication est faite par l’administrateur principal.`}</p>
  <div className="acts"><button className="btn" onClick={()=>onTab('news')}>Nouvel article</button><button className="btn line" onClick={()=>onTab('redaction')}>Ouvrir la rédaction</button>{admin&&<button className="btn line" onClick={()=>onTab('pages')}>Pages du site</button>}</div>
 </header>
 <div className="dash-grid">
  <section className="dash-card dash-main" aria-labelledby="dash-val">
   <header><h2 id="dash-val">À valider</h2><span className="cnt">{d.pending.length}</span></header>
   {d.pending.length?<ul className="dash-list">{d.pending.map(p=><li key={p.type+'-'+p.id}><div><strong>{p.label}</strong><span className="note">{CATS[p.type]?.label||p.type} · {p.author} · {dt(p.submitted_at)}</span></div><button type="button" className="btn line" onClick={()=>onTab(p.type)}>Relire</button></li>)}</ul>:<p className="note">{admin?'Aucun contenu en attente de validation.':'Aucun de vos contenus en attente de validation.'}</p>}
  </section>
  <section className="dash-card" aria-labelledby="dash-tasks">
   <header><h2 id="dash-tasks">Mes tâches</h2><span className="cnt">{d.tasks?.open||0}</span></header>
   {d.tasks?.list?.length?<ul className="dash-list compact">{d.tasks.list.map(t=><li key={t.id}><div><strong>{t.title}</strong><span className="note">{TST[t.status]||t.status}{t.dueDate?` · échéance ${t.dueDate.split('-').reverse().join('/')}`:''}</span></div>{t.overdue&&<span className="tag pending">En retard</span>}</li>)}</ul>:<p className="note">Aucune tâche assignée en cours.</p>}
   <div className="acts"><button type="button" className="btn line" onClick={()=>onTab('tasks')}>Ouvrir mes tâches</button></div>
   <p className="note">{d.projects?.active||0} projet{d.projects?.active>1?'s':''} actif{d.projects?.active>1?'s':''} dans l’équipe.</p>
  </section>
  <section className="dash-card" aria-labelledby="dash-pres">
   <header><h2 id="dash-pres">Présence du jour</h2><span className={'pr-status is-'+(d.presence?.todayStatus||'inactive')}>{PRESENCE_STATUS[d.presence?.todayStatus||'inactive']}</span></header>
   <p className="note"><strong>{d.presence?.todayPoints||0}</strong> point{(d.presence?.todayPoints||0)>1?'s':''} aujourd’hui · <strong>{d.presence?.activeDays30||0}</strong> jour{(d.presence?.activeDays30||0)>1?'s':''} actif{(d.presence?.activeDays30||0)>1?'s':''} sur 30 · série de <strong>{d.presence?.currentStreak||0}</strong> jour{(d.presence?.currentStreak||0)>1?'s':''}.</p>
   <div className="acts"><button type="button" className="btn line" onClick={()=>onTab('presence')}>Ouvrir la présence</button></div>
  </section>
  <section className="dash-card" aria-labelledby="dash-teamact">
   <header><h2 id="dash-teamact">Activité de l’équipe</h2><span className="cnt">{d.teamPresence?.activeToday||0}/{d.teamPresence?.totalMembers||0}</span></header>
   <p className="note">Membre{(d.teamPresence?.activeToday||0)>1?'s':''} actif{(d.teamPresence?.activeToday||0)>1?'s':''} aujourd’hui : {d.teamPresence?.activeUsers?.length?d.teamPresence.activeUsers.map(x=>x.displayName).join(', '):'personne pour le moment'}.</p>
   <div className="acts"><button type="button" className="btn line" onClick={()=>onTab('reports')}>Voir les rapports</button></div>
  </section>
  {admin&&<section className="dash-card" aria-labelledby="dash-req">
   <header><h2 id="dash-req">Demandes en attente</h2><span className="cnt">{d.quotes.pending+(d.messages.unhandled||0)}</span></header>
   <div className="dash-split"><button type="button" className="dash-num" onClick={()=>onTab('q')}><span className="label">Devis à traiter</span><strong>{d.quotes.pending}</strong><span className="note">sur {d.quotes.total}</span></button>
   <button type="button" className="dash-num" onClick={()=>onTab('m')}><span className="label">Messages à traiter</span><strong>{d.messages.unhandled||0}</strong><span className="note">sur {d.messages.total}</span></button></div>
   {d.quotes.recent.length>0&&<ul className="dash-list compact">{d.quotes.recent.slice(0,3).map(q=><li key={q.id}><div><strong>{q.full_name}</strong><span className="note">{q.service||q.event_type||'Demande'} · {q.event_date||q.created_at?.slice(0,10)}</span></div><span className={'tag '+q.status}>{ST[q.status]}</span></li>)}</ul>}
  </section>}
  <section className="dash-card" aria-labelledby="dash-drafts">
   <header><h2 id="dash-drafts">{admin?'Brouillons récents':'Vos brouillons'}</h2></header>
   {d.drafts.length?<ul className="dash-list compact">{d.drafts.map(x=><li key={x.type+'-'+x.id}><div><button type="button" className="linkbtn" onClick={()=>onTab(x.type)}>{x.label}</button><span className="note">{CATS[x.type]?.label||x.type} · {STATUS_LABEL[x.status]||x.status} · {dt(x.updated_at)}</span></div></li>)}</ul>:<p className="note">Aucun brouillon en cours.</p>}
  </section>
  <section className="dash-card" aria-labelledby="dash-media">
   <header><h2 id="dash-media">Médiathèque à classer</h2></header>
   <div className="dash-split"><button type="button" className="dash-num" onClick={()=>onTab('media')}><span className="label">Images</span><strong>{d.media.total}</strong><span className="note">au total</span></button>
   <button type="button" className="dash-num" onClick={()=>onTab('media')}><span className="label">Sans titre ni alt</span><strong>{d.media.missingAlt}</strong><span className="note">à compléter</span></button></div>
   <p className="note">{d.media.uncleaned?`${d.media.uncleaned} image${d.media.uncleaned>1?'s':''} historique${d.media.uncleaned>1?'s':''} pas encore nettoyée${d.media.uncleaned>1?'s':''} (lot 3b).`:'Toutes les images envoyées sont nettoyées (WebP, sans EXIF ni GPS).'}</p>
  </section>
  <section className="dash-card" aria-labelledby="dash-news">
   <header><h2 id="dash-news">Actualités en ligne</h2><span className="cnt">{d.items.news?.published||0}</span></header>
   <div className="dash-split"><button type="button" className="dash-num" onClick={()=>onTab('news')}><span className="label">À la une</span><strong>{d.news.featured}</strong><span className="note">épinglé{d.news.featured>1?'s':''}</span></button>
   <button type="button" className="dash-num" onClick={()=>onTab('news')}><span className="label">En images</span><strong>{d.news.photo}</strong><span className="note">sélectionné{d.news.photo>1?'s':''}</span></button></div>
   <p className="note"><strong>{d.news.views}</strong> lecture{d.news.views>1?'s':''} comptabilisée{d.news.views>1?'s':''} au total.</p>
   {d.news.top.length>0&&<ul className="dash-list compact">{d.news.top.map(x=><li key={x.id}><div><strong>{x.label}</strong><span className="note">{x.views} lecture{x.views>1?'s':''}</span></div></li>)}</ul>}
  </section>
  <section className="dash-card" aria-labelledby="dash-slots">
   <header><h2 id="dash-slots">Emplacements sans photo</h2><span className="cnt">{missing}</span></header>
   <div className="dash-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${pct} % des emplacements ont une photo`}><i style={{width:pct+'%'}}/></div>
   <p className="note"><strong>{d.slots.filled}</strong> / {d.slots.used} emplacements avec une photo · {pct} %</p>
   {d.slotsByPage.filter(x=>x.total>0).length>0&&<ul className="dash-bars">{d.slotsByPage.filter(x=>x.total>0).map(x=><li key={x.key}><span>{x.label}</span><i aria-hidden="true"><b style={{width:(x.total?Math.round(x.filled/x.total*100):0)+'%'}}/></i><span className="note">{x.filled}/{x.total}</span></li>)}</ul>}
   <div className="acts">{admin&&<button type="button" className="btn line" onClick={()=>onTab('ph')}>Voir les emplacements</button>}</div>
  </section>
  {admin&&<section className="dash-card" aria-labelledby="dash-part">
   <header><h2 id="dash-part">Partenaires</h2></header>
   <p className="note"><strong>{d.partners.withLogo}</strong> / {d.partners.total} partenaires avec un logo. Les autres s’affichent en lettres.</p>
   <div className="acts"><button type="button" className="btn line" onClick={()=>onTab('pt')}>Gérer les partenaires</button></div>
  </section>}
  <section className="dash-card" aria-labelledby="dash-act">
   <header><h2 id="dash-act">Activité récente</h2></header>
   {d.activity.length?<ul className="dash-list compact">{d.activity.map(a=><li key={a.id}><div><strong>{a.label||ACT[a.action]||a.action}</strong><span className="note">{ACT[a.action]||a.action}{a.user_email?' · '+a.user_email.split('@')[0]:''} · {dt(a.created_at)}</span></div></li>)}</ul>:<p className="note">Aucune activité pour le moment.</p>}
  </section>
 </div>
 </div>)}
