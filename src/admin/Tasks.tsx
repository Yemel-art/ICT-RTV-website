/* Tâches & projets (v1.5) : Kanban + liste des tâches, suivi des productions et projets.
   Toutes les données viennent des routes /api/admin/tasks et /api/admin/projects (droits vérifiés côté serveur). */
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {call,errMsg,frDate,frDateTime,dayStr,CATEGORIES,PRIORITIES,PROJECT_STATUSES,TASK_STATUSES,TASK_ORDER,type Member,type Project,type Task,type TaskDetail,type TaskStatus,type Priority,type Category} from './teamShared';
import TaskCalendar from './TaskCalendar';

type Me={id:number;email:string;displayName:string;role:'admin'|'intern'};
type TaskView='kanban'|'list'|'chrono'|'calendar';

export default function Tasks({me,initialProject,initialView}:{me:Me|null;initialProject?:number|null;initialView?:TaskView}){
 const isAdmin=me?.role==='admin';
 const [tab,setTab]=useState<'tasks'|'projects'>('tasks'),[view,setView]=useState<TaskView>(initialView??'kanban');
 const [projects,setProjects]=useState<Project[]>([]),[members,setMembers]=useState<Member[]>([]),[tasks,setTasks]=useState<Task[]>([]);
 const [loading,setLoading]=useState(true),[err,setErr]=useState(''),[archived,setArchived]=useState(false);
 const [fProject,setFProject]=useState(initialProject?String(initialProject):''),[fAssignee,setFAssignee]=useState(''),[fPriority,setFPriority]=useState(''),[fCategory,setFCategory]=useState(''),[fDue,setFDue]=useState(''),[q,setQ]=useState('');
 const [openId,setOpenId]=useState<number|null>(null),[newTask,setNewTask]=useState(false),[newDue,setNewDue]=useState(''),[projModal,setProjModal]=useState<{id?:number}|null>(null),[toast,setToast]=useState('');
 const [dragId,setDragId]=useState<number|null>(null),[overCol,setOverCol]=useState<string|null>(null);
 const timers=useRef<number[]>([]);
 useEffect(()=>()=>{timers.current.forEach(t=>clearTimeout(t))},[]);
 const flash=(m:string)=>{setToast(m);const t=window.setTimeout(()=>setToast(''),2600);timers.current.push(t)};

 const loadProjects=useCallback(async()=>{
  try{const list=await call<Project[]>('/api/admin/projects'+(archived?'?status=archived&includeArchived=1':''));setProjects(archived?list.filter(p=>p.status==='archived'):list)}catch(x){setErr(errMsg(x))}
 },[archived]);
 const loadTasks=useCallback(async()=>{
  try{setTasks(await call<Task[]>('/api/admin/tasks'))}catch(x){setErr(errMsg(x))}
 },[]);
 const loadAll=useCallback(async()=>{
  setErr('');
  try{const [m]=await Promise.all([call<Member[]>('/api/admin/team'),loadTasks(),loadProjects()]);setMembers(m)}catch(x){setErr(errMsg(x))}finally{setLoading(false)}
 },[loadTasks,loadProjects]);
 useEffect(()=>{loadAll()},[loadAll]);
 useEffect(()=>{loadProjects()},[archived,loadProjects]);
 useEffect(()=>{if(initialProject)setFProject(String(initialProject))},[initialProject]);

 const visible=useMemo(()=>{
  const ql=q.trim().toLowerCase();
  return tasks.filter(t=>{
   if(fProject&&String(t.projectId??'')!==fProject)return false;
   if(fAssignee==='me'&&t.assigneeId!==me?.id)return false;
   if(fAssignee==='none'&&t.assigneeId!==null)return false;
   if(fAssignee&&fAssignee!=='me'&&fAssignee!=='none'&&String(t.assigneeId??'')!==fAssignee)return false;
   if(fPriority&&t.priority!==fPriority)return false;
   if(fCategory&&t.category!==fCategory)return false;
   if(fDue==='overdue'&&!t.overdue)return false;
   if(fDue==='today'&&t.dueDate!==new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala'}).format(new Date()))return false;
   if(q&&!(t.title+' '+t.description+' '+(t.projectName||'')+' '+t.labels.join(' ')).toLowerCase().includes(ql))return false;
   if(t.projectId&&!projects.some(p=>p.id===t.projectId)&&!fProject)return false;
   return true;
  });
 },[tasks,projects,fProject,fAssignee,fPriority,fCategory,fDue,q,me?.id]);

 const resetFilters=()=>{setQ('');setFProject('');setFAssignee('');setFPriority('');setFCategory('');setFDue('')};
 const activeProjects=useMemo(()=>projects.filter(p=>p.status!=='archived'),[projects]);

 const move=async(t:Task,status:TaskStatus)=>{
  if(t.status===status)return;
  const prev=tasks;setTasks(list=>list.map(x=>x.id===t.id?{...x,status,overdue:status==='done'?false:x.overdue}:x));
  try{const {completedAt}=await call<TaskDetail>('/api/admin/tasks/'+t.id+'/status','POST',{status});setTasks(list=>list.map(x=>x.id===t.id?{...x,completedAt}:x));flash(status==='done'?'Tâche terminée.':'Statut mis à jour.')}
  catch(x){setTasks(prev);setErr(errMsg(x))}
 };
 const onDropColumn=async(status:TaskStatus)=>{
  setOverCol(null);const id=dragId;setDragId(null);if(!id)return;
  const t=tasks.find(x=>x.id===id);if(!t||t.status===status)return;move(t,status);
 };

 const openTask=async(id:number)=>{setNewTask(false);setOpenId(id)};

 /* Calendrier : glisser une tâche sur un autre jour change son échéance (PATCH partiel {dueDate}). */
 const reschedule=async(t:Task,date:string)=>{
  if(t.dueDate===date)return;
  const prev=tasks,today=dayStr();
  setTasks(list=>list.map(x=>x.id===t.id?{...x,dueDate:date,overdue:date<today&&x.status!=='done'}:x));
  try{await call<TaskDetail>('/api/admin/tasks/'+t.id,'PATCH',{dueDate:date});flash(date?`Échéance déplacée au ${frDate(date)}.`:'Échéance retirée.')}
  catch(x){setTasks(prev);setErr(errMsg(x))}
 };

 const onSaved=()=>{loadTasks();loadProjects();flash('Enregistré.')};

 return(<div className="team-page">
 <header className="page-head"><div><p className="label">Espace de travail</p><h1>Tâches & projets</h1><p className="note">Missions de l’équipe, productions (rédaction, vidéo, design, communication) et avancement des projets.</p></div>
  <div className="acts">
   <button type="button" className="btn" onClick={()=>{setNewDue('');setNewTask(true)}} disabled={!activeProjects.length&&false}>+ Nouvelle tâche</button>
   {isAdmin&&<button type="button" className="btn line" onClick={()=>setProjModal({})}>+ Nouveau projet</button>}
  </div></header>
 {toast&&<p className="okmsg" role="status">{toast}</p>}
 {err&&<p className="err" role="alert">{err}</p>}
 <div className="tabs" role="tablist" aria-label="Tâches ou projets">
  <button role="tab" aria-selected={tab==='tasks'} aria-pressed={tab==='tasks'} onClick={()=>setTab('tasks')}>Tâches <span className="cnt">{tasks.filter(t=>t.status!=='done').length}</span></button>
  <button role="tab" aria-selected={tab==='projects'} aria-pressed={tab==='projects'} onClick={()=>{setTab('projects');loadProjects()}}>Projets & productions <span className="cnt">{activeProjects.length}</span></button>
 </div>

 {tab==='tasks'&&<>
  <section className="red-filters" aria-label="Filtres des tâches">
   <div className="f red-search"><label htmlFor="tk-q">Recherche</label><input id="tk-q" type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Titre, description, étiquette…"/></div>
   <div className="f"><label htmlFor="tk-proj">Projet</label><select id="tk-proj" value={fProject} onChange={e=>setFProject(e.target.value)}><option value="">Tous les projets</option>{activeProjects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
   <div className="f"><label htmlFor="tk-ass">Assigné à</label><select id="tk-ass" value={fAssignee} onChange={e=>setFAssignee(e.target.value)}><option value="">Toute l’équipe</option><option value="me">Moi</option><option value="none">Non assigné</option>{members.map(m=><option key={m.id} value={m.id}>{m.displayName}</option>)}</select></div>
   <div className="f"><label htmlFor="tk-pri">Priorité</label><select id="tk-pri" value={fPriority} onChange={e=>setFPriority(e.target.value)}><option value="">Toutes</option>{(Object.keys(PRIORITIES) as Priority[]).map(p=><option key={p} value={p}>{PRIORITIES[p]}</option>)}</select></div>
   <div className="f"><label htmlFor="tk-cat">Catégorie</label><select id="tk-cat" value={fCategory} onChange={e=>setFCategory(e.target.value)}><option value="">Toutes</option>{(Object.keys(CATEGORIES) as Category[]).map(c=><option key={c} value={c}>{CATEGORIES[c]}</option>)}</select></div>
   <div className="f"><label htmlFor="tk-fdue">Échéance</label><select id="tk-fdue" value={fDue} onChange={e=>setFDue(e.target.value)}><option value="">Toutes</option><option value="overdue">En retard</option><option value="today">Aujourd’hui</option></select></div>
   <div className="f"><label htmlFor="tk-view">Affichage</label><select id="tk-view" value={view} onChange={e=>setView(e.target.value as TaskView)}><option value="kanban">Kanban</option><option value="list">Liste</option><option value="chrono">Chronologie</option><option value="calendar">Calendrier</option></select></div>
   <button type="button" className="btn line red-reset" onClick={resetFilters}>Réinitialiser</button>
  </section>
  {loading?<p role="status">Chargement…</p>:<>
   {visible.length===0&&<p className="note tk-none">{tasks.length?'Aucune tâche ne correspond aux filtres.':(isAdmin?'Aucune tâche pour le moment. Créez un projet puis une tâche avec « Nouvelle tâche ».':'Aucune tâche pour le moment. Créez-en une avec « Nouvelle tâche ».')}</p>}
   {view==='kanban'?
   <div className="tk-board" role="list" aria-label="Tableau des tâches">
    {TASK_ORDER.map(st=>{
     const col=visible.filter(t=>t.status===st);
     return <section key={st} className={'tk-col'+(overCol===st?' is-over':'')} aria-label={TASK_STATUSES[st]} onDragOver={e=>{e.preventDefault();setOverCol(st)}} onDragLeave={e=>{if(e.currentTarget===e.target)setOverCol(null)}} onDrop={e=>{e.preventDefault();onDropColumn(st)}}>
      <header><h2>{TASK_STATUSES[st]}</h2><span className="cnt">{col.length}</span></header>
      <div className="tk-col-body">
       {col.map(t=><TaskCard key={t.id} t={t} onOpen={()=>openTask(t.id)} onMove={s=>move(t,s)} onDragStart={e=>{setDragId(t.id);e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(t.id))}catch{}}} onDragEnd={()=>{setDragId(null);setOverCol(null)}} dragging={dragId===t.id}/>)}
       {col.length===0&&<p className="note tk-empty">Aucune tâche</p>}
      </div>
     </section>;
    })}
   </div>:view==='list'?
   <div className="tk-listwrap"><table className="tk-table"><thead><tr><th scope="col">Tâche</th><th scope="col">Projet</th><th scope="col">Assigné</th><th scope="col">Priorité</th><th scope="col">Statut</th><th scope="col">Échéance</th></tr></thead>
    <tbody>{visible.map(t=><tr key={t.id} className={t.overdue?'is-late':''}>
     <td><button type="button" className="linkbtn" onClick={()=>openTask(t.id)}>{t.title}</button></td>
     <td>{t.projectName||'-'}</td>
     <td>{t.assignee?.displayName||'-'}</td>
     <td><PriorityTag p={t.priority}/></td>
     <td><select aria-label={'Statut de '+t.title} value={t.status} onChange={e=>move(t,e.target.value as TaskStatus)}>{TASK_ORDER.map(s=><option key={s} value={s}>{TASK_STATUSES[s]}</option>)}</select></td>
     <td>{t.dueDate?<span className={t.overdue?'late':''}>{frDate(t.dueDate)}</span>:'-'}</td>
    </tr>)}</tbody></table></div>:view==='chrono'?
   <TaskChrono tasks={visible} onOpen={openTask} onMove={(t,s)=>move(t,s)}/>:
   <TaskCalendar tasks={visible} today={dayStr()} onOpen={openTask} onNew={date=>{setNewDue(date);setNewTask(true)}} onReschedule={reschedule}/>}
  </>}
 </>}

 {tab==='projects'&&<ProjectsPanel projects={projects} archived={archived} setArchived={setArchived} members={members} isAdmin={!!isAdmin} onEdit={id=>setProjModal({id})} onOpenTasks={(id)=>{setFProject(String(id));setTab('tasks')}} onChanged={()=>{loadProjects();loadTasks()}} flash={flash}/>}

 {(openId!==null||newTask)&&<TaskDrawer key={(openId??'new')+'-'+newDue} id={newTask?null:openId} defaultProject={fProject} defaultDue={newDue} me={me} projects={activeProjects} members={members} onClose={()=>{setOpenId(null);setNewTask(false)}} onSaved={()=>{onSaved()}} onCreated={(id)=>{setNewTask(false);setOpenId(id);onSaved()}} onDeleted={()=>{setOpenId(null);setNewTask(false);loadTasks();loadProjects();flash('Tâche supprimée.')}}/>}
 {projModal&&<ProjectModal id={projModal.id} members={members} onClose={()=>setProjModal(null)} onSaved={()=>{setProjModal(null);loadProjects();loadTasks();flash('Projet enregistré.')}}/>}
 </div>);
}

/* Vue chronologique (v1.7) : les tâches rangées par échéance, de la plus urgente à la plus lointaine.
   En retard → Aujourd'hui → Demain → dates à venir → Sans échéance. Jour local Africa/Douala (dayStr). */
function TaskChrono({tasks,onOpen,onMove}:{tasks:Task[];onOpen:(id:number)=>void;onMove:(t:Task,s:TaskStatus)=>void}){
 const today=dayStr(),tomorrow=(()=>{const [y,m,d]=today.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+1)).toISOString().slice(0,10)})();
 const pOrder:Record<Priority,number>={urgent:0,high:1,normal:2,low:3};
 const byStatus=(a:Task,b:Task)=>TASK_ORDER.indexOf(a.status)-TASK_ORDER.indexOf(b.status)||pOrder[a.priority]-pOrder[b.priority]||a.position-b.position||a.id-b.id;
 const groups:{key:string;label:string;sub:string;tone:string;items:Task[]}[]=[];
 const late=tasks.filter(t=>t.overdue).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')||byStatus(a,b));
 if(late.length)groups.push({key:'late',label:'En retard',sub:`${late.length} tâche${late.length>1?'s':''}`,tone:'is-late',items:late});
 const dated=new Map<string,Task[]>();
 for(const t of tasks){if(t.overdue||!t.dueDate)continue;const a=dated.get(t.dueDate);if(a)a.push(t);else dated.set(t.dueDate,[t])}
 for(const d of [...dated.keys()].sort()){
  const items=dated.get(d)!.sort(byStatus),[y,m,dd]=d.split('-').map(Number),date=new Date(Date.UTC(y,m-1,dd));
  const wd=date.toLocaleDateString('fr-FR',{weekday:'short',timeZone:'UTC'}),mon=date.toLocaleDateString('fr-FR',{month:'short',timeZone:'UTC'});
  const rel=d===today?"Aujourd'hui":d===tomorrow?'Demain':'';
  groups.push({key:d,label:rel||`${dd} ${mon}`,sub:`${wd} · ${d.split('-').reverse().join('/')}`,tone:d===today?'is-today':'',items});
 }
 const undated=tasks.filter(t=>!t.dueDate).sort(byStatus);
 if(undated.length)groups.push({key:'none',label:'Sans échéance',sub:`${undated.length} tâche${undated.length>1?'s':''}`,tone:'is-none',items:undated});
 if(!groups.length)return <p className="note tk-none">Aucune tâche à afficher.</p>;
 return(<ol className="tk-chrono" aria-label="Tâches par échéance">
  {groups.map(g=><li key={g.key} className={'tk-chrono-g '+g.tone}>
   <div className="tk-chrono-date"><span className="tk-chrono-lbl">{g.label}</span><span className="tk-chrono-sub">{g.sub}</span></div>
   <ol className="tk-chrono-items">
    {g.items.map(t=><li key={t.id} className={'tk-chrono-row is-'+t.status+(t.overdue?' is-late':'')}>
     <i className="tk-chrono-dot" aria-hidden="true"/>
     <button type="button" className="tk-chrono-main" onClick={()=>onOpen(t.id)}>
      <span className="tk-chrono-title">{t.title}</span>
      <span className="tk-card-meta">
       {t.projectName&&<span className="tk-proj">{t.projectName}</span>}
       <span className="tk-cat">{CATEGORIES[t.category]}</span>
       <PriorityTag p={t.priority}/>
       {t.dueDate&&<span className={t.overdue?'late':'tk-due'}>{frDate(t.dueDate)}</span>}
       <span className="tk-ass">{t.assignee?.displayName||'Non assigné'}</span>
      </span>
     </button>
     <label className="tk-move"><span className="sr-only">Statut de {t.title}</span>
      <select aria-label={'Statut de '+t.title} value={t.status} onChange={e=>onMove(t,e.target.value as TaskStatus)}>{TASK_ORDER.map(s=><option key={s} value={s}>{TASK_STATUSES[s]}</option>)}</select>
     </label>
    </li>)}
   </ol>
  </li>)}
 </ol>);
}

function PriorityTag({p}:{p:Priority}){return <span className={'tk-pri is-'+p}>{PRIORITIES[p]}</span>}

function TaskCard({t,onOpen,onMove,onDragStart,onDragEnd,dragging}:{t:Task;onOpen:()=>void;onMove:(s:TaskStatus)=>void;onDragStart:(e:React.DragEvent)=>void;onDragEnd:()=>void;dragging:boolean}){
 return(<article className={'tk-card'+(dragging?' is-drag':'')+(t.overdue?' is-late':'')} draggable onDragStart={onDragStart} onDragEnd={onDragEnd}>
  <button type="button" className="tk-card-main" onClick={onOpen}>
   <span className="tk-card-title">{t.title}</span>
   <span className="tk-card-meta">
    {t.projectName&&<span className="tk-proj">{t.projectName}</span>}
    <span className="tk-cat">{CATEGORIES[t.category]}</span>
   </span>
   <span className="tk-card-meta">
    <PriorityTag p={t.priority}/>
    {t.dueDate&&<span className={t.overdue?'late':'tk-due'}>{frDate(t.dueDate)}</span>}
    <span className="tk-ass">{t.assignee?.displayName||'Non assigné'}</span>
   </span>
   {t.labels.length>0&&<span className="tk-labels">{t.labels.slice(0,4).map(l=><span key={l} className="tk-label">#{l}</span>)}</span>}
  </button>
  <label className="tk-move"><span className="sr-only">Déplacer « {t.title} »</span>
   <select aria-label={'Déplacer '+t.title} value={t.status} onChange={e=>onMove(e.target.value as TaskStatus)}>{TASK_ORDER.map(s=><option key={s} value={s}>{TASK_STATUSES[s]}</option>)}</select>
  </label>
 </article>);
}

/* ---- Panneau Projets & productions ---- */
function ProjectsPanel({projects,archived,setArchived,members,isAdmin,onEdit,onOpenTasks,onChanged,flash}:{projects:Project[];archived:boolean;setArchived:(b:boolean)=>void;members:Member[];isAdmin:boolean;onEdit:(id:number)=>void;onOpenTasks:(id:number)=>void;onChanged:()=>void;flash:(m:string)=>void}){
 const [confirmDel,setConfirmDel]=useState<number|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState<number|null>(null);
 const act=async(id:number,action:'archive'|'restore'|'delete',p:Project)=>{
  setErr('');setBusy(id);
  try{
   if(action==='delete'){await call('/api/admin/projects/'+id,'DELETE');setConfirmDel(null)}
   else await call('/api/admin/projects/'+id+'/'+action,'POST');
   onChanged();flash(action==='archive'?'Projet archivé.':action==='restore'?'Projet restauré.':'Projet supprimé.');
  }catch(x){setErr(errMsg(x))}finally{setBusy(null)}
 };
 const catCount=(c:Category)=>projects.filter(p=>p.category===c&&p.status!=='archived').length;
 return(<div className="pg-panel">
  {err&&<p className="err" role="alert">{err}</p>}
  <div className="pg-toolbar">
   <p className="note">{archived?'Projets archivés : consultables, restaurables par la direction.':'Projets actifs et en pause. Les tâches d’un projet archivé ne sont plus proposées.'}</p>
   <label className="chk"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/> Voir les archives</label>
  </div>
  {!archived&&<div className="pg-stats" aria-label="Répartition par pôle">{(Object.keys(CATEGORIES) as Category[]).map(c=><span key={c} className="tag">{CATEGORIES[c]} · {catCount(c)}</span>)}</div>}
  {projects.length===0?<div className="dash-card"><p className="note">{archived?'Aucun projet archivé.':'Aucun projet pour le moment.'}{isAdmin&&!archived?' Créez le premier avec « Nouveau projet ».':''}</p></div>:
   <ul className="pg-list">{projects.map(p=>{
    const owner=p.owner||members.find(m=>m.id===p.ownerId)||null;
    const pct=p.stats.total?Math.round(p.stats.done/p.stats.total*100):0;
    const lateDue=!!p.dueDate&&p.dueDate<new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala'}).format(new Date())&&p.status!=='archived';
    return(<li key={p.id} className={'pg-card is-'+p.status}>
     <div className="pg-head">
      <div><h3>{p.name}</h3><p className="note">{p.client?`Client : ${p.client} · `:''}{CATEGORIES[p.category]} · Référent : {owner?.displayName||'—'}{p.dueDate?` · Échéance : ${frDate(p.dueDate)}`:''}</p></div>
      <div className="pg-tags"><span className={'tag is-'+p.status}>{PROJECT_STATUSES[p.status]}</span>{lateDue&&<span className="tag is-late">Échéance dépassée</span>}</div>
     </div>
     {p.description&&<p className="pg-desc">{p.description}</p>}
     <div className="pg-progress"><div className="dash-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${pct} % des tâches terminées`}><i style={{width:pct+'%'}}/></div>
      <span className="note"><strong>{p.stats.done}</strong>/{p.stats.total} tâche{p.stats.total>1?'s':''} terminée{p.stats.done>1?'s':''}{p.stats.late>0?` · ${p.stats.late} en retard`:''}</span></div>
     <div className="acts pg-acts">
      <button type="button" className="btn line" onClick={()=>onOpenTasks(p.id)}>Voir les tâches</button>
      {p.driveUrl&&<a className="btn line" href={p.driveUrl} target="_blank" rel="noopener noreferrer">Ouvrir dans Drive ↗</a>}
      {p.discordThreadId&&<span className="tag">Discord lié</span>}
      {isAdmin&&<>
       <button type="button" className="btn line" onClick={()=>onEdit(p.id)}>Modifier</button>
       {p.status==='archived'?<button type="button" className="btn line" disabled={busy===p.id} onClick={()=>act(p.id,'restore',p)}>Restaurer</button>:<button type="button" className="btn line" disabled={busy===p.id} onClick={()=>act(p.id,'archive',p)}>Archiver</button>}
       {confirmDel===p.id?<><button type="button" className="btn" disabled={busy===p.id} onClick={()=>act(p.id,'delete',p)}>Confirmer la suppression</button><button type="button" className="btn line" onClick={()=>setConfirmDel(null)}>Annuler</button></>:<button type="button" className="btn line" onClick={()=>setConfirmDel(p.id)}>Supprimer</button>}
      </>}
     </div>
    </li>);
   })}</ul>}
 </div>);
}

/* ---- Fiche projet (création / modification, direction uniquement) ---- */
function ProjectModal({id,members,onClose,onSaved}:{id?:number;members:Member[];onClose:()=>void;onSaved:()=>void}){
 const [loading,setLoading]=useState(!!id),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 const [name,setName]=useState(''),[client,setClient]=useState(''),[category,setCategory]=useState<Category>('redaction'),[status,setStatus]=useState<'active'|'paused'>('active'),[ownerId,setOwnerId]=useState(''),[dueDate,setDueDate]=useState(''),[driveUrl,setDriveUrl]=useState(''),[description,setDescription]=useState('');
 useEffect(()=>{
  if(!id)return;call<Project>('/api/admin/projects/'+id).then(p=>{setName(p.name);setClient(p.client);setCategory(p.category);setStatus(p.status==='paused'?'paused':'active');setOwnerId(p.ownerId?String(p.ownerId):'');setDueDate(p.dueDate||'');setDriveUrl(p.driveUrl||'');setDescription(p.description)}).catch(x=>setErr(errMsg(x))).finally(()=>setLoading(false));
 },[id]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setErr('');setBusy(true);
  try{const body={name,client,category,status,ownerId:ownerId?Number(ownerId):null,dueDate,driveUrl,description};
   if(id)await call('/api/admin/projects/'+id,'PATCH',body);else await call('/api/admin/projects','POST',body);
   onSaved();
  }catch(x){setErr(errMsg(x))}finally{setBusy(false)}
 };
 return(<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="tk-modal" role="dialog" aria-modal="true" aria-labelledby="pg-modal-t">
  <header><h2 id="pg-modal-t">{id?'Modifier le projet':'Nouveau projet'}</h2><button type="button" className="btn line" onClick={onClose}>Fermer</button></header>
  {loading?<p role="status">Chargement…</p>:
  <form className="form tk-form" onSubmit={submit}>
   <div className="f"><label htmlFor="pg-name">Nom du projet *</label><input id="pg-name" required maxLength={140} value={name} onChange={e=>setName(e.target.value)} placeholder="ex. Reportage campus / Clip artiste X"/></div>
   <div className="tk-form-grid">
    <div className="f"><label htmlFor="pg-client">Client / demandeur</label><input id="pg-client" maxLength={100} value={client} onChange={e=>setClient(e.target.value)}/></div>
    <div className="f"><label htmlFor="pg-cat">Pôle / catégorie</label><select id="pg-cat" value={category} onChange={e=>setCategory(e.target.value as Category)}>{(Object.keys(CATEGORIES) as Category[]).map(c=><option key={c} value={c}>{CATEGORIES[c]}</option>)}</select></div>
    <div className="f"><label htmlFor="pg-status">Statut</label><select id="pg-status" value={status} onChange={e=>setStatus(e.target.value as 'active'|'paused')}><option value="active">Actif</option><option value="paused">En pause</option></select></div>
    <div className="f"><label htmlFor="pg-owner">Référent</label><select id="pg-owner" value={ownerId} onChange={e=>setOwnerId(e.target.value)}><option value="">Aucun</option>{members.map(m=><option key={m.id} value={m.id}>{m.displayName}</option>)}</select></div>
    <div className="f"><label htmlFor="pg-due">Échéance</label><input id="pg-due" type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></div>
    <div className="f"><label htmlFor="pg-drive">Lien Google Drive</label><input id="pg-drive" type="url" maxLength={500} value={driveUrl} onChange={e=>setDriveUrl(e.target.value)} placeholder="https://drive.google.com/…"/></div>
   </div>
   <div className="f"><label htmlFor="pg-desc">Description</label><textarea id="pg-desc" rows={3} maxLength={4000} value={description} onChange={e=>setDescription(e.target.value)}/></div>
   {err&&<p className="err" role="alert">{err}</p>}
   <div className="acts"><button className="btn" disabled={busy}>{busy?'Enregistrement…':id?'Enregistrer':'Créer le projet'}</button><button type="button" className="btn line" onClick={onClose}>Annuler</button></div>
  </form>}
 </div></div>);
}

/* ---- Fiche tâche (drawer) : création, édition, statut, checklist, commentaires ---- */
function TaskDrawer({id,defaultProject,defaultDue,me,projects,members,onClose,onSaved,onCreated,onDeleted}:{id:number|null;defaultProject?:string;defaultDue?:string;me:Me|null;projects:Project[];members:Member[];onClose:()=>void;onSaved:()=>void;onCreated:(id:number)=>void;onDeleted:()=>void}){
 const [t,setT]=useState<TaskDetail|null>(null),[loading,setLoading]=useState(!!id),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[confirmDel,setConfirmDel]=useState(false);
 const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[projectId,setProjectId]=useState(defaultProject&&projects.some(p=>String(p.id)===defaultProject)?defaultProject:''),[category,setCategory]=useState<Category>('redaction'),[status,setStatus]=useState<TaskStatus>('todo'),[priority,setPriority]=useState<Priority>('normal'),[assigneeId,setAssigneeId]=useState(''),[dueDate,setDueDate]=useState(defaultDue||''),[labels,setLabels]=useState(''),[driveUrl,setDriveUrl]=useState('');
 const [newItem,setNewItem]=useState(''),[newComment,setNewComment]=useState(''),[items,setItems]=useState<{id:number;title:string;done:boolean}[]>([]),[comments,setComments]=useState<{id:number;userId:number|null;author:string;body:string;createdAt:string}[]>([]);
 const fill=(x:TaskDetail)=>{setT(x);setTitle(x.title);setDescription(x.description);setProjectId(x.projectId?String(x.projectId):'');setCategory(x.category);setStatus(x.status);setPriority(x.priority);setAssigneeId(x.assigneeId?String(x.assigneeId):'');setDueDate(x.dueDate||'');setLabels(x.labels.join(', '));setDriveUrl(x.driveUrl||'');setItems(x.checklist.map(c=>({id:c.id,title:c.title,done:c.done})));setComments(x.comments)};
 useEffect(()=>{
  if(id){call<TaskDetail>('/api/admin/tasks/'+id).then(fill).catch(x=>setErr(errMsg(x))).finally(()=>setLoading(false))}
 },[id]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[onClose]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setErr('');setBusy(true);
  try{
   const body={title,description,projectId:projectId?Number(projectId):null,category,status,priority,assigneeId:assigneeId?Number(assigneeId):null,dueDate,labels,driveUrl};
   if(id){const x=await call<TaskDetail>('/api/admin/tasks/'+id,'PATCH',body);fill(x)}else{const x=await call<TaskDetail>('/api/admin/tasks','POST',body);fill(x);onCreated(x.id);return}
   onSaved();
  }catch(x){setErr(errMsg(x))}finally{setBusy(false)}
 };
 const del=async()=>{if(!id)return;setErr('');setBusy(true);try{await call('/api/admin/tasks/'+id,'DELETE');onDeleted()}catch(x){setErr(errMsg(x));setBusy(false)}};
 const addItem=async()=>{const v=newItem.trim();if(!v||!id)return;setErr('');try{const x=await call<{id:number;title:string;done:boolean}>('/api/admin/tasks/'+id+'/checklist','POST',{title:v});setItems(l=>[...l,x]);setNewItem('')}catch(x){setErr(errMsg(x))}};
 const toggleItem=async(it:{id:number;title:string;done:boolean})=>{if(!id)return;try{await call('/api/admin/tasks/'+id+'/checklist/'+it.id,'PATCH',{done:!it.done});setItems(l=>l.map(x=>x.id===it.id?{...x,done:!x.done}:x))}catch(x){setErr(errMsg(x))}};
 const delItem=async(it:{id:number})=>{if(!id)return;try{await call('/api/admin/tasks/'+id+'/checklist/'+it.id,'DELETE');setItems(l=>l.filter(x=>x.id!==it.id))}catch(x){setErr(errMsg(x))}};
 const addComment=async()=>{const v=newComment.trim();if(!v||!id)return;setErr('');try{const x=await call<{id:number;userId:number|null;author:string;body:string;createdAt:string}>('/api/admin/tasks/'+id+'/comments','POST',{body:v});setComments(l=>[...l,x]);setNewComment('')}catch(x){setErr(errMsg(x))}};
 const delComment=async(cid:number)=>{if(!id)return;try{await call('/api/admin/tasks/'+id+'/comments/'+cid,'DELETE');setComments(l=>l.filter(x=>x.id!==cid))}catch(x){setErr(errMsg(x))}};
 const canDelete=!!id&&!!t&&(me?.role==='admin'||t.createdBy===me?.id);
 return(<div className="search-ov tk-ov" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><aside className="tk-drawer" role="dialog" aria-modal="true" aria-labelledby="tk-drawer-t">
  <header><div><p className="label">{id?'Fiche tâche':'Nouvelle tâche'}</p><h2 id="tk-drawer-t">{id?(t?.title||'…'):'Créer une tâche'}</h2>{t?.project&&<p className="note">Projet : {t.project.name}</p>}</div><button type="button" className="btn line" onClick={onClose}>Fermer</button></header>
  {loading?<p role="status">Chargement…</p>:
  <form className="form tk-form" onSubmit={save}>
   <div className="f"><label htmlFor="tk-title">Titre *</label><input id="tk-title" required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} placeholder="ex. Monter le reportage campus"/></div>
   <div className="tk-form-grid">
    <div className="f"><label htmlFor="tk-project">Projet</label><select id="tk-project" value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Sans projet</option>{projects.filter(p=>p.status!=='archived').map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
    <div className="f"><label htmlFor="tk-category">Catégorie</label><select id="tk-category" value={category} onChange={e=>setCategory(e.target.value as Category)}>{(Object.keys(CATEGORIES) as Category[]).map(c=><option key={c} value={c}>{CATEGORIES[c]}</option>)}</select></div>
    <div className="f"><label htmlFor="tk-status">Statut</label><select id="tk-status" value={status} onChange={e=>setStatus(e.target.value as TaskStatus)}>{TASK_ORDER.map(s=><option key={s} value={s}>{TASK_STATUSES[s]}</option>)}</select></div>
    <div className="f"><label htmlFor="tk-priority">Priorité</label><select id="tk-priority" value={priority} onChange={e=>setPriority(e.target.value as Priority)}>{(Object.keys(PRIORITIES) as Priority[]).map(p=><option key={p} value={p}>{PRIORITIES[p]}</option>)}</select></div>
    <div className="f"><label htmlFor="tk-assignee">Assigné à</label><select id="tk-assignee" value={assigneeId} onChange={e=>setAssigneeId(e.target.value)}><option value="">Non assigné</option>{members.map(m=><option key={m.id} value={m.id}>{m.displayName}</option>)}</select></div>
    <div className="f"><label htmlFor="tk-due">Échéance</label><input id="tk-due" type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></div>
   </div>
   <div className="f"><label htmlFor="tk-desc">Description</label><textarea id="tk-desc" rows={3} maxLength={4000} value={description} onChange={e=>setDescription(e.target.value)}/></div>
   <div className="tk-form-grid">
    <div className="f"><label htmlFor="tk-labels">Étiquettes (séparées par des virgules)</label><input id="tk-labels" maxLength={200} value={labels} onChange={e=>setLabels(e.target.value)} placeholder="ex. terrain, urgent"/></div>
    <div className="f"><label htmlFor="tk-drive">Lien Google Drive</label><input id="tk-drive" type="url" maxLength={500} value={driveUrl} onChange={e=>setDriveUrl(e.target.value)} placeholder="https://drive.google.com/…"/></div>
   </div>
   {err&&<p className="err" role="alert">{err}</p>}
   <div className="acts"><button className="btn" disabled={busy}>{busy?'Enregistrement…':id?'Enregistrer':'Créer la tâche'}</button>{id&&canDelete&&!confirmDel&&<button type="button" className="btn line" onClick={()=>setConfirmDel(true)}>Supprimer</button>}{id&&canDelete&&confirmDel&&<><button type="button" className="btn" disabled={busy} onClick={del}>Confirmer la suppression</button><button type="button" className="btn line" onClick={()=>setConfirmDel(false)}>Annuler</button></>}</div>
  </form>}
  {id&&t&&<div className="tk-extra">
   <section aria-labelledby="tk-check-t"><h3 id="tk-check-t">Checklist <span className="note">{items.filter(x=>x.done).length}/{items.length}</span></h3>
    {items.length>0&&<ul className="tk-check">{items.map(it=><li key={it.id}><label className="chk"><input type="checkbox" checked={it.done} onChange={()=>toggleItem(it)}/> <span className={it.done?'is-done':''}>{it.title}</span></label><button type="button" className="linkbtn" aria-label={'Retirer '+it.title} onClick={()=>delItem(it)}>Retirer</button></li>)}</ul>}
    <div className="tk-inline"><input aria-label="Nouvel élément de checklist" value={newItem} maxLength={200} onChange={e=>setNewItem(e.target.value)} placeholder="Ajouter une étape…" onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addItem()}}}/><button type="button" className="btn line" onClick={addItem} disabled={!newItem.trim()}>Ajouter</button></div>
   </section>
   <section aria-labelledby="tk-comm-t"><h3 id="tk-comm-t">Commentaires de travail <span className="note">{comments.length}</span></h3>
    {comments.length>0?<ul className="tk-comments">{comments.map(c=><li key={c.id}><p className="tk-c-meta"><strong>{c.author}</strong> · {frDateTime(c.createdAt)}{(me?.role==='admin'||c.userId===me?.id)&&<button type="button" className="linkbtn" onClick={()=>delComment(c.id)}>Supprimer</button>}</p><p>{c.body}</p></li>)}</ul>:<p className="note">Aucun commentaire.</p>}
    <div className="tk-inline"><input aria-label="Nouveau commentaire" value={newComment} maxLength={2000} onChange={e=>setNewComment(e.target.value)} placeholder="Écrire un commentaire…" onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addComment()}}}/><button type="button" className="btn line" onClick={addComment} disabled={!newComment.trim()}>Publier</button></div>
   </section>
  </div>}
 </aside></div>);
}
