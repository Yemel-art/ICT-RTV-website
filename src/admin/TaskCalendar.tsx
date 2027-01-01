/* Calendrier des tâches (v1.7, janvier 2027) : vue mensuelle reliée aux vraies tâches de l'équipe.
   - chaque tâche apparaît au jour de son échéance (jour local Africa/Douala, comme dayStr) ;
   - clic sur un jour : panneau du jour ; bouton « Ajouter une tâche ce jour » ouvre la fiche tâche avec
     l'échéance préremplie (TaskDrawer.defaultDue dans Tasks.tsx) ;
   - clic sur une tâche : ouvre sa fiche ;
   - glisser-déposer une tâche sur un autre jour : PATCH /api/admin/tasks/:id {dueDate} (mise à jour optimiste
     gérée par le parent, retour arrière en cas d'erreur). */
import {useMemo,useState} from 'react';
import {CATEGORIES,frDate,TASK_ORDER,TASK_STATUSES,type Task,type TaskStatus} from './teamShared';

const WD_SHORT=['lun.','mar.','mer.','jeu.','ven.','sam.','dim.'];
const WD_LONG=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
const MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const ymd=(y:number,m:number,d:number)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const daysInMonth=(y:number,m:number)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const mondayIndex=(y:number,m:number)=>(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
const addMonth=(y:number,m:number,d:number)=>{const t=y*12+(m-1)+d;return {y:Math.floor(t/12),m:t%12+1}};
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const longDate=(date:string)=>{const [y,m,d]=date.split('-').map(Number);return `${WD_LONG[(new Date(Date.UTC(y,m-1,d)).getUTCDay()+6)%7]} ${d} ${MONTHS[m-1]} ${y}`};
const shortMon=(y:number,m:number)=>`${MONTHS[m-1]} ${y}`;

export default function TaskCalendar({tasks,today,onOpen,onNew,onReschedule}:{
 tasks:Task[];today:string;onOpen:(id:number)=>void;onNew:(date:string)=>void;onReschedule:(t:Task,date:string)=>void;
}){
 const [ym,setYm]=useState(()=>{const [y,m]=today.split('-').map(Number);return {y,m}});
 const [sel,setSel]=useState<string>(today);
 const [dragId,setDragId]=useState<number|null>(null),[overDay,setOverDay]=useState<string|null>(null);

 const byDay=useMemo(()=>{const m=new Map<string,Task[]>();for(const t of tasks){if(!t.dueDate)continue;const arr=m.get(t.dueDate);if(arr)arr.push(t);else m.set(t.dueDate,[t])}
  for(const arr of m.values())arr.sort((a,b)=>TASK_ORDER.indexOf(a.status)-TASK_ORDER.indexOf(b.status)||a.position-b.position||a.id-b.id);
  return m},[tasks]);
 const withoutDue=useMemo(()=>tasks.filter(t=>!t.dueDate).length,[tasks]);

 const cells=useMemo(()=>{
  const first=mondayIndex(ym.y,ym.m),total=daysInMonth(ym.y,ym.m),prev=addMonth(ym.y,ym.m,-1),prevTotal=daysInMonth(prev.y,prev.m);
  const out:{date:string;d:number;inMonth:boolean}[]=[];
  for(let i=0;i<first;i++){const d=prevTotal-first+i+1;out.push({date:ymd(prev.y,prev.m,d),d,inMonth:false})}
  for(let d=1;d<=total;d++)out.push({date:ymd(ym.y,ym.m,d),d,inMonth:true});
  while(out.length%7)out.push({date:ymd(addMonth(ym.y,ym.m,1).y,addMonth(ym.y,ym.m,1).m,out.length-first-total+1),d:out.length-first-total+1,inMonth:false});
  return out},[ym.y,ym.m]);

 const monthTasks=useMemo(()=>tasks.filter(t=>!!t.dueDate&&t.dueDate.startsWith(`${ym.y}-${String(ym.m).padStart(2,'0')}-`)),[tasks,ym.y,ym.m]);
 const lateCount=monthTasks.filter(t=>t.overdue).length;
 const selTasks=sel?byDay.get(sel)??[]:[];
 const goMonth=(d:number)=>{const n=addMonth(ym.y,ym.m,d);setYm(n);const p=`${n.y}-${String(n.m).padStart(2,'0')}-`;setSel(today.startsWith(p)?today:'');setOverDay(null)};
 const goToday=()=>{const [y,m]=today.split('-').map(Number);setYm({y,m});setSel(today);setOverDay(null)};
 const inCurrentMonth=today.startsWith(`${ym.y}-${String(ym.m).padStart(2,'0')}-`);

 return(<section className="tk-cal-wrap" aria-label="Calendrier des tâches">
  <div className="tk-cal-bar">
   <div className="tk-cal-title">
    <p className="label">Calendrier des échéances</p>
    <h2 aria-live="polite">{cap(shortMon(ym.y,ym.m))}</h2>
    <p className="note">{monthTasks.length} tâche{monthTasks.length>1?'s':''} ce mois{lateCount?` · ${lateCount} en retard`:''}</p>
   </div>
   <div className="tk-cal-nav" role="group" aria-label="Changer de mois">
    <button type="button" className="btn line" onClick={()=>goMonth(-1)} aria-label="Mois précédent">‹</button>
    <button type="button" className="btn line" onClick={goToday} disabled={inCurrentMonth&&sel===today}>Aujourd'hui</button>
    <button type="button" className="btn line" onClick={()=>goMonth(1)} aria-label="Mois suivant">›</button>
   </div>
  </div>

  <div className="tk-cal-layout">
   <div className="tk-cal" role="grid" aria-label={`Tâches de ${shortMon(ym.y,ym.m)}`}>
    <div className="tk-cal-dows" role="row">{WD_SHORT.map((w,i)=><span key={w} role="columnheader" aria-label={WD_LONG[i]}>{w}</span>)}</div>
    <div className="tk-cal-grid" role="rowgroup">
     {cells.map(c=>{
      const dayTasks=byDay.get(c.date)??[];
      const late=dayTasks.some(t=>t.overdue);
      const cls='tk-cal-cell'+(c.inMonth?'':' is-out')+(c.date===today?' is-today':'')+(c.date===sel?' is-sel':'')+(overDay===c.date?' is-over':'')+(late?' has-late':'');
      return <div key={c.date} role="gridcell" aria-selected={c.date===sel} aria-label={`${longDate(c.date)}, ${dayTasks.length} tâche${dayTasks.length>1?'s':''}`} className={cls}
       onClick={()=>c.inMonth&&setSel(c.date)}
       onDragOver={e=>{if(!c.inMonth)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(overDay!==c.date)setOverDay(c.date)}}
       onDragLeave={e=>{if(e.currentTarget===e.target&&overDay===c.date)setOverDay(null)}}
       onDrop={e=>{e.preventDefault();const id=Number(e.dataTransfer.getData('text/plain'))||dragId;setOverDay(null);setDragId(null);
        if(!id||!c.inMonth)return;const t=tasks.find(x=>x.id===id);if(t&&t.dueDate!==c.date)onReschedule(t,c.date)}}>
       <div className="tk-cal-top">
        <span className="tk-cal-num">{c.d}</span>
        {c.date===today&&<span className="tk-cal-now">auj.</span>}
        {c.inMonth&&<button type="button" className="tk-cal-add" aria-label={`Ajouter une tâche le ${frDate(c.date)}`} title="Ajouter une tâche ce jour" onClick={e=>{e.stopPropagation();onNew(c.date)}}>+</button>}
       </div>
       {c.inMonth&&dayTasks.length>0&&<div className="tk-cal-chips">
        {dayTasks.slice(0,3).map(t=><button key={t.id} type="button" draggable className={`tk-cal-chip is-${t.status}`+(t.overdue?' is-late':'')+(dragId===t.id?' is-drag':'')}
         title={`${t.title}${t.projectName?` · ${t.projectName}`:''}${t.overdue?' · en retard':''}`}
         onClick={e=>{e.stopPropagation();onOpen(t.id)}}
         onDragStart={e=>{setDragId(t.id);e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(t.id))}catch{}}}
         onDragEnd={()=>{setDragId(null);setOverDay(null)}}>
         <i className="tk-cal-dot" aria-hidden="true"/><span>{t.title}</span></button>)}
        {dayTasks.length>3&&<button type="button" className="tk-cal-more" onClick={e=>{e.stopPropagation();setSel(c.date)}}>+{dayTasks.length-3} autre{dayTasks.length-3>1?'s':''}</button>}
       </div>}
      </div>;
     })}
    </div>
   </div>

   <aside className="tk-cal-side" aria-label="Tâches du jour sélectionné">
    {sel?<>
     <p className="label">Jour sélectionné</p>
     <h3>{cap(longDate(sel))}</h3>
     {selTasks.length===0?<p className="note">Aucune tâche prévue ce jour.</p>:<ul className="tk-cal-list">
      {selTasks.map(t=><li key={t.id} className={'is-'+t.status+(t.overdue?' is-late':'')}>
       <button type="button" className="tk-cal-item" onClick={()=>onOpen(t.id)}>
        <span className="tk-cal-item-t">{t.title}</span>
        <span className="tk-cal-item-m">
         <span className="tk-cat">{CATEGORIES[t.category]}</span>
         <span className={`tk-cal-st is-${t.status}`}>{TASK_STATUSES[t.status]}</span>
         {t.projectName&&<span className="tk-proj">{t.projectName}</span>}
         {t.assignee&&<span className="tk-ass">{t.assignee.displayName}</span>}
        </span>
       </button>
      </li>)}
     </ul>}
     <div className="acts"><button type="button" className="btn line" onClick={()=>onNew(sel)}>+ Ajouter une tâche ce jour</button></div>
    </>:<p className="note">Choisissez un jour dans le calendrier pour voir ses tâches, ou cliquez sur « + » dans une case.</p>}
    <p className="note tk-cal-foot">{tasks.length} tâche{tasks.length>1?'s':''} affichée{tasks.length>1?'s':''}{withoutDue?` · ${withoutDue} sans échéance (voir Chronologie)`:''}.</p>
   </aside>
  </div>
 </section>);
}
