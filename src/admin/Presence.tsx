/* Présence (v1.6, lot 3) : heatmap 53 semaines façon GitHub, statut du jour, activités déclarées,
   dernières contributions, export CSV (direction) et recalcul de l'historique (direction).
   Tout est calculé côté serveur (jour local Africa/Douala) ; les points ne mélangent jamais présence,
   régularité et productivité (voir la page Rapports pour les trois indicateurs séparés). */
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {call,errMsg,frDate,frDateTime,dayStr,type Project} from './teamShared';
import {ACTIVITY_TYPES,ACTIVITY_LABELS,PRESENCE_STATUS,CONTRIB_POINTS,type ActivityType,type PresenceDay,type PresenceResponse} from './presenceShared';

type Me={id:number;email:string;displayName:string;role:'admin'|'intern'};

const addDays=(day:string,n:number)=>{const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const niceDay=(day:string)=>{try{return new Date(day+'T12:00:00Z').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}catch{return day}};
const statusClass=(s:'active'|'declared'|'inactive')=>'pr-status is-'+s;
const cellTitle=(d:PresenceDay)=>{
 if(!d.count)return `${niceDay(d.day)} — aucune activité`;
 const parts=[`${d.count} contribution${d.count>1?'s':''}`,`${d.points} point${d.points>1?'s':''}`];
 if(d.declared&&!d.auto)parts.push('activité déclarée');
 return `${niceDay(d.day)} — ${parts.join(' · ')}`;
};

export default function Presence({me}:{me:Me|null}){
 const [scope,setScope]=useState('me');
 const [data,setData]=useState<PresenceResponse|null>(null),[loading,setLoading]=useState(true),[err,setErr]=useState(''),[toast,setToast]=useState('');
 const [formOpen,setFormOpen]=useState(false),[projects,setProjects]=useState<Project[]>([]),[recalc,setRecalc]=useState(false);
 const isAdmin=me?.role==='admin';
 const toastTimer=useRef<number|undefined>(undefined);
 const flash=(m:string)=>{setToast(m);window.clearTimeout(toastTimer.current);toastTimer.current=window.setTimeout(()=>setToast(''),3200)};
 useEffect(()=>()=>window.clearTimeout(toastTimer.current),[]);
 const load=useCallback(async()=>{setLoading(true);try{setData(await call<PresenceResponse>('/api/admin/presence?userId='+encodeURIComponent(scope)));setErr('')}catch(x){setErr(errMsg(x))}finally{setLoading(false)}},[scope]);
 useEffect(()=>{load()},[load]);

 const weeks=useMemo(()=>{
  if(!data)return [];
  const first=data.days[0];if(!first)return [];
  const startWd=(new Date(first.day+'T00:00:00Z').getUTCDay()+6)%7; /* lundi = 0 */
  const cells:(PresenceDay|null)[]=[];
  for(let i=0;i<startWd;i++)cells.push(null);
  for(const d of data.days)cells.push(d);
  while(cells.length%7)cells.push(null);
  const out:((PresenceDay|null)[])[]=[];
  for(let i=0;i<cells.length;i+=7)out.push(cells.slice(i,i+7));
  return out;
 },[data]);

 const openForm=async()=>{setErr('');setFormOpen(true);try{setProjects(await call<Project[]>('/api/admin/projects'))}catch{setProjects([])}};

 const removeActivity=async(id:number,label:string)=>{
  if(!window.confirm(`Supprimer l’activité déclarée « ${label} » ? Le point correspondant sera retiré.`))return;
  setErr('');
  try{await call('/api/admin/activities/'+id,'DELETE');flash('Activité déclarée supprimée.');await load()}
  catch(x){setErr(errMsg(x))}
 };

 const recompute=async()=>{
  if(!window.confirm('Recalculer tout l’historique de présence depuis les journaux (contenus, médias, tâches) et les activités déclarées ? Les contributions actuelles seront remplacées.'))return;
  setErr('');setRecalc(true);
  try{const r=await call<{ok:boolean;count:number}>('/api/admin/contributions/recompute','POST');flash(`Historique recalculé : ${r.count} contribution${r.count>1?'s':''}.`);await load()}
  catch(x){setErr(errMsg(x))}finally{setRecalc(false)}
 };

 const s=data?.summary;
 const status=s?.todayStatus||'inactive';
 return(<div className="team-page pr-page">
  <header className="page-head">
   <div><p className="label">Espace de travail</p><h1>Présence</h1>
    <p className="note">Une journée est comptée active dès qu’une contribution réelle est enregistrée sur le site (contenu, média, tâche) ou dès qu’une activité hors ligne est déclarée. Jour local Africa/Douala.</p></div>
   <div className="acts pr-head-acts">
    <button type="button" className="btn" onClick={openForm}>Déclarer une activité</button>
    {isAdmin&&<a className="btn line" href={'/api/admin/presence/export.csv?userId='+encodeURIComponent(scope)}>Exporter CSV</a>}
   </div>
  </header>
  {toast&&<p className="okmsg" role="status">{toast}</p>}
  {err&&<p className="err" role="alert">{err}</p>}
  {formOpen&&<ActivityForm projects={projects} onClose={()=>setFormOpen(false)} onSaved={async()=>{setFormOpen(false);flash('Activité déclarée enregistrée.');await load()}}/>}

  <div className="pr-toolbar">
   <div className="f"><label htmlFor="pr-scope">Afficher</label>
    <select id="pr-scope" value={scope} onChange={e=>setScope(e.target.value)}>
     <option value="me">Moi</option>
     <option value="all">Toute l’équipe</option>
     {data?.members.filter(m=>m.id!==me?.id).map(m=><option key={m.id} value={String(m.id)}>{m.displayName}</option>)}
    </select>
   </div>
   {isAdmin&&<button type="button" className="btn line pr-recalc" disabled={recalc} onClick={recompute}>{recalc?'Recalcul…':'Recalculer l’historique'}</button>}
  </div>

  {loading&&!data?<p role="status">Chargement…</p>:!data?null:<>
   <div className="pr-stats">
    <div className="pr-stat"><span className="label">Aujourd’hui</span><strong className={statusClass(status)}>{PRESENCE_STATUS[status]}</strong><span className="note">{s!.todayPoints} point{s!.todayPoints>1?'s':''} aujourd’hui</span></div>
    <div className="pr-stat"><span className="label">Jours actifs (période)</span><strong>{s!.activeDays}</strong><span className="note">{s!.declaredDays} jour{s!.declaredDays>1?'s':''} avec activité déclarée</span></div>
    <div className="pr-stat"><span className="label">Série en cours</span><strong>{s!.currentStreak} j</strong><span className="note">Meilleure série : {s!.longestStreak} j</span></div>
    <div className="pr-stat"><span className="label">Points d’activité (période)</span><strong>{s!.totalPoints}</strong><span className="note">Indicateur de présence uniquement</span></div>
   </div>

   <section className="pr-card" aria-labelledby="pr-heat-t">
    <header><h2 id="pr-heat-t">Calendrier d’activité</h2><span className="note">{frDate(data.from)} → {frDate(data.to)}</span></header>
    <div className="pr-cal">
     <div className="pr-wd" aria-hidden="true"><span>Lun</span><span/><span>Mer</span><span/><span>Ven</span><span/><span/></div>
     <div className="pr-heat" role="img" aria-label={`Calendrier d’activité du ${niceDay(data.from)} au ${niceDay(data.to)} : ${s!.activeDays} jour(s) actif(s).`}>
      {weeks.map((w,i)=><div className="pr-week" key={i}>{w.map((d,j)=>d?<span key={d.day} className={'pr-cell lv-'+d.level} title={cellTitle(d)} aria-hidden="true"/>:<span key={'e'+i+'-'+j} className="pr-cell is-empty" aria-hidden="true"/>)}</div>)}
     </div>
    </div>
    <div className="pr-legend" aria-hidden="true"><span className="note">Moins</span>{[0,1,2,3,4].map(l=><span key={l} className={'pr-cell lv-'+l}/>)}<span className="note">Plus</span></div>
   </section>

   <section className="pr-card" aria-labelledby="pr-act-t">
    <header><h2 id="pr-act-t">Activités déclarées</h2><span className="note">{data.activities.length} sur la période</span></header>
    {data.activities.length===0?<p className="note">Aucune activité déclarée sur la période. Utilisez « Déclarer une activité » pour une enquête, un tournage, une interview, une réunion…</p>:
    <ul className="pr-act-list">{data.activities.map(a=><li key={a.id}>
     <div className="pr-act-main"><div><span className="tag">{a.typeLabel}</span>{data.scope==='team'&&<span className="tag">{a.author}</span>}<strong>{a.label}</strong></div>
      <span className="note">{frDate(a.day)}{a.projectName?' · Projet : '+a.projectName:''}{a.note?' — '+a.note:''}</span></div>
     {isAdmin&&<button type="button" className="btn line pr-del" onClick={()=>removeActivity(a.id,a.label)}>Supprimer</button>}
    </li>)}</ul>}
   </section>

   <section className="pr-card" aria-labelledby="pr-recent-t">
    <header><h2 id="pr-recent-t">Dernières contributions</h2><span className="note">{data.recent.length} affichée{data.recent.length>1?'s':''}</span></header>
    {data.recent.length===0?<p className="note">Aucune contribution sur la période.</p>:
    <ul className="pr-recent">{data.recent.map(c=><li key={c.id}>
     <div className="pr-recent-main"><div><strong>{c.typeLabel}</strong>{c.label&&<span className="pr-recent-label"> · {c.label}</span>}</div>
      <span className="note">{(data.scope==='team'?c.author+' · ':'')+frDateTime(c.createdAt)+(c.source==='declare'?' · déclaré':'')}</span></div>
     <span className="tag pr-pts">+{c.points} pt{c.points>1?'s':''}</span>
    </li>)}</ul>}
   </section>

   <details className="pr-rules"><summary>Règles et points d’activité</summary>
    <ul>{Object.values(CONTRIB_POINTS).map((line,i)=><li key={i}>{line}</li>)}</ul>
    <p className="note">Anti-doublon : une même action sur un même contenu n’est comptée qu’une fois par jour. L’enregistrement automatique des brouillons n’est pas compté. Les activités déclarées sont enregistrées avec leur date, leur type et un libellé, sans géolocalisation. Les trois indicateurs (présence active, régularité, productivité) sont séparés dans la page Rapports.</p>
   </details>
  </>}
 </div>);
}

function ActivityForm({projects,onClose,onSaved}:{projects:Project[];onClose:()=>void;onSaved:()=>Promise<void>|void}){
 const today=dayStr(),minDay=addDays(today,-7);
 const [type,setType]=useState<ActivityType>('enquete'),[label,setLabel]=useState(''),[projectId,setProjectId]=useState(''),[day,setDay]=useState(today),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();setErr('');
  if(label.trim().length<2){setErr(errMsg(new Error('label')));return}
  setBusy(true);
  try{await call('/api/admin/activities','POST',{type,label:label.trim(),projectId:projectId?Number(projectId):null,day,note:note.trim()});await onSaved()}
  catch(x){setErr(errMsg(x))}finally{setBusy(false)}
 };
 return(<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="tk-modal" role="dialog" aria-modal="true" aria-labelledby="pr-form-t">
   <header><div><p className="label">Présence</p><h2 id="pr-form-t">Déclarer une activité</h2></div><button type="button" className="btn line" onClick={onClose}>Fermer</button></header>
   <p className="note">Pour le travail hors ligne (enquête, interview, tournage, montage, réunion…). Choisissez aujourd’hui ou un jour des 7 derniers jours.</p>
   <form className="form tk-form" onSubmit={submit}>
    <div className="tk-form-grid">
     <div className="f"><label htmlFor="pr-f-type">Type d’activité</label><select id="pr-f-type" value={type} onChange={e=>setType(e.target.value as ActivityType)}>{ACTIVITY_TYPES.map(t=><option key={t} value={t}>{ACTIVITY_LABELS[t]}</option>)}</select></div>
     <div className="f"><label htmlFor="pr-f-day">Date</label><input id="pr-f-day" type="date" min={minDay} max={today} value={day} onChange={e=>setDay(e.target.value)} required/></div>
     <div className="f pr-f-full"><label htmlFor="pr-f-label">Libellé</label><input id="pr-f-label" maxLength={160} value={label} onChange={e=>setLabel(e.target.value)} placeholder="ex. Tournage du reportage au marché de Bonapriso" required/></div>
     <div className="f pr-f-full"><label htmlFor="pr-f-project">Projet (optionnel)</label><select id="pr-f-project" value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Aucun projet</option>{projects.map(p=><option key={p.id} value={String(p.id)}>{p.name}</option>)}</select></div>
     <div className="f pr-f-full"><label htmlFor="pr-f-note">Note (optionnel)</label><textarea id="pr-f-note" rows={3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)} placeholder="Contexte, lieu, personnes rencontrées…"/></div>
    </div>
    {err&&<p className="err" role="alert">{err}</p>}
    <div className="acts"><button className="btn" disabled={busy}>{busy?'Enregistrement…':'Déclarer l’activité'}</button><button type="button" className="btn line" onClick={onClose}>Annuler</button></div>
   </form>
  </div>
 </div>);
}
