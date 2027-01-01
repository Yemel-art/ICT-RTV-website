/* Tableau de bord (v1.8, janvier 2027) — une page de décision, pas un rapport.
   Inspiré des dashboards « action-first » (référence Fieldnote montrée par Jonathan) sans copier la marque :
   1. En-tête : date et heure, période (7 / 30 jours), action principale « Nouvel article ».
   2. Carte d'activité de l'équipe : un grand chiffre (points sur la période), évolution, série de points
      ou de barres sur 60 jours (données /api/admin/overview, activitySeries) et les repères du jour.
   3. Deux blocs côte à côte : « Contenus » (ce qui est en ligne, avec bande de points et état) et
      « À traiter » (la file des décisions : contenus à valider, tâches en retard, devis, messages).
   4. En bas, des cartes secondaires compactes et régulières (mêmes espacements, même échelle typo).
   Toutes les données viennent de GET /api/admin/overview (filtrées par rôle côté serveur). */
import {useEffect,useMemo,useState} from 'react';import {CFG} from './Items';
type Status='pending'|'reviewed'|'completed';
type SeriesDay={day:string;points:number;users:number};
type TaskQ={id:number;title:string;status:string;priority:string;dueDate:string|null;assignee:string|null;overdue:boolean};
type Ov={
 role:'admin'|'intern';
 activitySeries:SeriesDay[];
 taskOverview:{open:number;overdue:number;today:number;list:TaskQ[]};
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
 presence:{todayStatus:'active'|'declared'|'inactive';todayPoints:number;activeDays30:number;currentStreak:number};
 teamPresence:{activeToday:number;totalMembers:number;activeUsers:{id:number;displayName:string}[]};
};
const TST:Record<string,string>={todo:'À faire',doing:'En cours',review:'À relire',done:'Terminé'};
const H={'X-Requested-With':'ict-admin'};
const ST:Record<Status,string>={pending:'En attente',reviewed:'Examinée',completed:'Terminée'};
const CATS=CFG as Record<string,{label:string}>;
const ACT:Record<string,string>={'item.created':'Contenu créé','item.revised':'Contenu modifié (révision)','item.submitted':'Contenu soumis','item.published':'Contenu publié','item.changes_requested':'Corrections demandées','item.unpublished':'Contenu dépublié','item.deleted':'Contenu supprimé','media.uploaded':'Image envoyée','media.updated':'Métadonnées modifiées','media.deleted':'Image supprimée','quote.updated':'Demande mise à jour','quote.deleted':'Demande supprimée','message.handled':'Message traité','message.reopened':'Message rouvert','account.created':'Compte créé','account.updated':'Compte modifié','account.deleted':'Compte supprimé','item.updated':'Contenu modifié','project.created':'Projet créé','project.updated':'Projet modifié','project.archived':'Projet archivé','project.restored':'Projet restauré','project.deleted':'Projet supprimé','task.created':'Tâche créée','task.updated':'Tâche modifiée','task.status':'Statut de tâche','task.completed':'Tâche terminée','task.deleted':'Tâche supprimée','task.comment':'Commentaire de tâche','profile.updated':'Profil mis à jour','activity.declared':'Activité déclarée','activity.deleted':'Activité déclarée supprimée','contributions.recomputed':'Présence recalculée'};
const STATUS_LABEL:Record<string,string>={draft:'Brouillon',pending:'À valider',changes:'À corriger',published:'Publié'};
const TYPE_LABEL:Record<string,string>={news:'Actualités',events:'Événements',podcasts:'Podcasts',shows:'Émissions',radio:'Programmes',team:'Équipe',stats:'Chiffres'};
const TYPE_ORDER=['news','events','podcasts','shows','radio','team','stats'];
const dt=(s:string|null|undefined)=>{if(!s)return '';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
const frShort=(s:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?`${m[3]}/${m[2]}`:s};
const frLong=(s:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?`${m[3]}/${m[2]}/${m[1]}`:s};
const rel=(s:string|null|undefined)=>{if(!s)return '';const t=new Date(s).getTime();if(!Number.isFinite(t))return '';const m=Math.max(1,Math.round((Date.now()-t)/60000));if(m<60)return `il y a ${m} min`;const h=Math.round(m/60);if(h<24)return `il y a ${h} h`;if(h<48)return 'hier';try{return new Date(s).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}catch{return ''}};
const dayLabel=(s:string)=>{try{return new Date(s+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'})}catch{return s}};
const plural=(n:number,w:string,p?:string)=>`${n} ${n>1?(p||w+'s'):w}`;

type QItem={key:string;kind:string;title:string;meta:string;when:string;tone?:string;to:string;act:string};

export default function Dashboard({me,onTab}:{me:{displayName:string;role:'admin'|'intern'}|null;onTab:(t:string)=>void}){
 const [d,setD]=useState<Ov|null>(null),[err,setErr]=useState('');
 const [range,setRange]=useState<7|30>(7),[chart,setChart]=useState<'dots'|'bars'>('dots');
 useEffect(()=>{fetch('/api/admin/overview',{headers:H}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(setD).catch(()=>setErr('Chargement impossible. Rechargez la page.'))},[]);
 const series=useMemo(()=>d?.activitySeries||[],[d]);
 if(err)return <p className="err" role="alert">{err}</p>;
 if(!d)return <p role="status">Chargement.</p>;
 const admin=d.role==='admin',missing=d.slots.used-d.slots.filled,pct=d.slots.used?Math.round(d.slots.filled/d.slots.used*100):0;
 const now=new Date();
 const dateLabel=now.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const timeLabel=now.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 const firstName=String(me?.displayName||'').split(' ')[0]||'';

 /* ---- Activité : période (7 / 30 jours), évolution vs période précédente ---- */
 const days=series.slice(-range);
 const sum=(a:SeriesDay[])=>a.reduce((s,x)=>s+x.points,0);
 const total=sum(days),prev=sum(series.slice(-range*2,-range));
 const delta=prev>0?Math.round((total-prev)/prev*100):(total>0?null:0);
 const maxP=Math.max(1,...days.map(x=>x.points));
 const activeDays=days.filter(x=>x.points>0).length;
 const todayP=series[series.length-1]||{day:'',points:0,users:0};
 const ROWS=8;
 const teamActive=d.teamPresence?.activeToday||0,teamTotal=d.teamPresence?.totalMembers||0;
 const activeNames=(d.teamPresence?.activeUsers||[]).slice(0,4).map(x=>x.displayName).join(', ');

 /* ---- File « À traiter » : ce qui attend une décision, dans l'ordre de priorité ---- */
 const queue:QItem[]=[];
 for(const t of (d.taskOverview?.list||[]).filter(x=>x.overdue).slice(0,2))queue.push({key:'t'+t.id,kind:'Tâche en retard',title:t.title,meta:`${t.assignee||'Non assignée'}${t.dueDate?` · échéance ${frShort(t.dueDate)}`:''}`,when:'',tone:'is-late',to:'tasks',act:'Voir'});
 for(const p of d.pending.slice(0,2))queue.push({key:'p'+p.id,kind:'Contenu à valider',title:p.label,meta:`${CATS[p.type]?.label||p.type} · ${p.author}`,when:rel(p.submitted_at),to:p.type,act:'Relire'});
 if(admin){
  for(const q of d.quotes.recent.filter(x=>x.status==='pending').slice(0,1))queue.push({key:'q'+q.id,kind:'Devis en attente',title:q.full_name,meta:[q.service||q.event_type,q.event_date].filter(Boolean).join(' · '),when:rel(q.created_at),to:'q',act:'Traiter'});
  for(const m of d.messages.recent.filter(x=>!x.handled).slice(0,1))queue.push({key:'m'+m.id,kind:'Message non traité',title:m.subject,meta:`De ${m.name}`,when:rel(m.created_at),to:'m',act:'Répondre'});
 }
 const queueShown=queue.slice(0,5);
 const needsCount=d.pending.length+(admin?d.quotes.pending+(d.messages.unhandled||0):0)+(d.taskOverview?.overdue||0);
 const setupIssues=[...(admin&&d.settings.missing.length?[`coordonnées : ${d.settings.missing.join(', ')}`]:[]),...(admin&&d.partners.total>0&&d.partners.withLogo<d.partners.total?[`logos partenaires : ${d.partners.withLogo}/${d.partners.total}`]:[])];

 return(<div className="dash">
 <header className="dash-head">
  <div className="dash-head-l"><p className="label">{dateLabel} · {timeLabel}</p><h1>Bonjour {firstName||'à vous'}.</h1></div>
  <div className="dash-head-r">
   <div className="dash-range" role="group" aria-label="Période du graphique">{( [7,30] as const).map(r=><button key={r} type="button" aria-pressed={range===r} onClick={()=>setRange(r)}>{r} jours</button>)}</div>
   <button type="button" className="btn" onClick={()=>onTab('news')}>+ Nouvel article</button>
  </div>
 </header>
 {setupIssues.length>0&&<p className="dash-alert" role="note"><span className="label">À compléter</span><span>{setupIssues.join(' · ')}</span><button type="button" className="linkbtn" onClick={()=>onTab('settings')}>Ouvrir les réglages <span aria-hidden="true">→</span></button></p>}

 <section className="dash-hero" aria-labelledby="dash-act-h">
  <header className="dash-hero-head">
   <div><p className="label">Vue d'ensemble</p><h2 id="dash-act-h">Activité de l'équipe</h2></div>
   <div className="dash-hero-tools">
    <div className="dash-seg" role="group" aria-label="Type de graphique">
     <button type="button" aria-pressed={chart==='dots'} onClick={()=>setChart('dots')}>Points</button>
     <button type="button" aria-pressed={chart==='bars'} onClick={()=>setChart('bars')}>Barres</button>
    </div>
    <button type="button" className="btn line dash-link" onClick={()=>onTab('reports')}>Rapports <span aria-hidden="true">→</span></button>
   </div>
  </header>
  <div className="dash-hero-body">
   <div className="dash-kpi">
    <p className="dash-kpi-num">{total}<span> pts</span></p>
    <p className="dash-kpi-delta">
     {delta===null?<span className="dash-delta">Premiers points</span>:<span className={'dash-delta'+(delta>0?' is-up':delta<0?' is-down':'')}>{delta>0?'+':''}{delta} %</span>}
     <span className="note">sur {plural(days.length,'jour')} · {plural(activeDays,'jour actif','jours actifs')}</span>
    </p>
    <dl className="dash-kpi-list">
     <div><dt>Aujourd'hui</dt><dd><strong>{todayP.points}</strong> pts · {plural(todayP.users,'membre actif','membres actifs')}</dd></div>
     <div><dt>Série en cours</dt><dd><strong>{d.presence?.currentStreak||0}</strong> {plural(d.presence?.currentStreak||0,'jour')}</dd></div>
     <div><dt>À traiter</dt><dd><strong>{needsCount}</strong> {needsCount>1?'éléments':'élément'}</dd></div>
    </dl>
   </div>
   <div className="dash-chart-wrap" role="img" aria-label={range===30?`${total} points sur 30 jours`:`${total} points sur 7 jours`}>
    <div className={'dash-chart is-'+chart} style={{gridTemplateColumns:`repeat(${Math.max(days.length,1)},minmax(0,1fr))`}}>
     {days.map(x=>{
      const level=x.points?Math.max(1,Math.round(x.points/maxP*ROWS)):0;
      return <div key={x.day} className="dash-col" title={`${dayLabel(x.day)} : ${plural(x.points,'point')}`}>
       {chart==='dots'?<span className="dash-col-stack">{Array.from({length:ROWS},(_,i)=><i key={i} className={i<level?'on':''}/>)}</span>
        :<span className="dash-col-bar" style={{height:`${x.points?Math.max(4,Math.round(x.points/maxP*100)):0}%`}}/>}
      </div>})}
    </div>
    <div className="dash-axis" aria-hidden="true"><span>{days[0]?dayLabel(days[0].day):''}</span><span>{days[Math.floor(days.length/2)]?dayLabel(days[Math.floor(days.length/2)].day):''}</span><span>aujourd'hui</span></div>
   </div>
  </div>
  <footer className="dash-hero-foot">
   <p className="note"><strong>{teamActive} / {teamTotal}</strong> {plural(teamActive,'membre actif','membres actifs')} aujourd'hui{activeNames?` : ${activeNames}${teamActive>4?'…':''}`:' pour le moment'}.</p>
   <div className="acts"><button type="button" className="btn line" onClick={()=>onTab('presence')}>Ouvrir la présence</button></div>
  </footer>
 </section>

 <div className="dash-main-grid">
  <section className="dash-card" aria-labelledby="dash-contents-h">
   <header className="dash-card-head"><h2 id="dash-contents-h">Contenus</h2><button type="button" className="linkbtn" onClick={()=>onTab('redaction')}>Tous les contenus <span aria-hidden="true">→</span></button></header>
   <ul className="dash-rows">
    {TYPE_ORDER.map(k=>{const it=d.items[k];if(!it)return null;const dots=12,ratio=it.total?it.published/it.total:0,filled=it.total===0?0:it.published===it.total?dots:Math.max(it.published?1:0,Math.round(ratio*dots));
     const state=it.total===0?'Vide':it.published===it.total?'En ligne':`${it.total-it.published} hors ligne`;
     return <li key={k}><button type="button" className="dash-row" onClick={()=>onTab(k)}>
      <span className="dash-row-name"><strong>{TYPE_LABEL[k]||k}</strong><span>{it.published} / {it.total} en ligne</span></span>
      <span className="dash-dots" aria-hidden="true">{Array.from({length:dots},(_,i)=><i key={i} className={i<filled?'on':''}/>)}</span>
      <span className={'dash-pill'+(it.total>0&&it.published===it.total?' is-live':'')}>{state}</span>
     </button></li>;})}
   </ul>
  </section>

  <section className="dash-card dash-queue-card" aria-labelledby="dash-queue-h">
   <header className="dash-card-head"><h2 id="dash-queue-h">À traiter <span className="dash-badge">{needsCount}</span></h2>{admin&&<button type="button" className="linkbtn" onClick={()=>onTab('requests')}>Toutes les demandes <span aria-hidden="true">→</span></button>}</header>
   {queueShown.length?<ul className="dash-queue">{queueShown.map(it=><li key={it.key} className={'dash-q'+(it.tone?' '+it.tone:'')}>
    <span className="dash-q-kind">{it.kind}</span>
    <div className="dash-q-main"><strong>{it.title}</strong><span className="note">{it.meta}{it.when?` · ${it.when}`:''}</span></div>
    <button type="button" className="btn line dash-q-btn" onClick={()=>onTab(it.to)}>{it.act}</button>
   </li>)}</ul>:<div className="dash-empty"><p className="note">{admin?'Rien ne vous attend pour l\'instant : aucune validation, aucun devis, aucun message, aucune tâche en retard.':'Rien ne vous attend pour l\'instant : aucun contenu à valider, aucune tâche en retard.'}</p><button type="button" className="btn line" onClick={()=>onTab('redaction')}>Ouvrir la rédaction</button></div>}
  </section>
 </div>

 <div className="dash-grid">
  <section className="dash-card" aria-labelledby="dash-tasks">
   <header className="dash-card-head"><h2 id="dash-tasks">Mes tâches</h2><span className="dash-cnt">{d.tasks?.open||0}</span></header>
   {d.tasks?.list?.length?<ul className="dash-list compact">{d.tasks.list.slice(0,4).map(t=><li key={t.id}><div><strong>{t.title}</strong><span className="note">{TST[t.status]||t.status}{t.dueDate?` · échéance ${frShort(t.dueDate)}`:''}</span></div>{t.overdue&&<span className="dash-pill is-late">En retard</span>}</li>)}</ul>:<p className="note">Aucune tâche assignée en cours.</p>}
   <div className="dash-foot"><span className="note">{plural(d.projects?.active||0,'projet actif','projets actifs')} dans l'équipe.</span><button type="button" className="btn line" onClick={()=>onTab('tasks')}>Ouvrir mes tâches</button></div>
  </section>

  <section className="dash-card" aria-labelledby="dash-news">
   <header className="dash-card-head"><h2 id="dash-news">Actualités en ligne</h2><span className="dash-cnt">{d.items.news?.published||0}</span></header>
   <div className="dash-split"><button type="button" className="dash-num" onClick={()=>onTab('news')}><span className="label">À la une</span><strong>{d.news.featured}</strong><span className="note">épinglé{d.news.featured>1?'s':''}</span></button>
   <button type="button" className="dash-num" onClick={()=>onTab('news')}><span className="label">En images</span><strong>{d.news.photo}</strong><span className="note">sélectionné{d.news.photo>1?'s':''}</span></button></div>
   <p className="note"><strong>{d.news.views}</strong> lecture{d.news.views>1?'s':''} comptabilisée{d.news.views>1?'s':''} au total.</p>
   {d.news.top.length>0&&<ul className="dash-list compact">{d.news.top.slice(0,2).map(x=><li key={x.id}><div><strong>{x.label}</strong><span className="note">{plural(x.views,'lecture')}</span></div></li>)}</ul>}
  </section>

  <section className="dash-card" aria-labelledby="dash-media">
   <header className="dash-card-head"><h2 id="dash-media">Médiathèque</h2><button type="button" className="linkbtn" onClick={()=>onTab('media')}>Ouvrir <span aria-hidden="true">→</span></button></header>
   <div className="dash-split"><button type="button" className="dash-num" onClick={()=>onTab('media')}><span className="label">Images</span><strong>{d.media.total}</strong><span className="note">au total</span></button>
   <button type="button" className="dash-num" onClick={()=>onTab('media')}><span className="label">Sans titre ni alt</span><strong>{d.media.missingAlt}</strong><span className="note">à compléter</span></button></div>
   <p className="note">{d.media.uncleaned?`${plural(d.media.uncleaned,'image historique')} pas encore nettoyée${d.media.uncleaned>1?'s':''}.`:'Toutes les images envoyées sont nettoyées (WebP, sans EXIF ni GPS).'}</p>
  </section>

  {admin&&<section className="dash-card" aria-labelledby="dash-slots">
   <header className="dash-card-head"><h2 id="dash-slots">Emplacements sans photo</h2><span className="dash-cnt">{missing}</span></header>
   <div className="dash-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${pct} % des emplacements ont une photo`}><i style={{width:pct+'%'}}/></div>
   <p className="note"><strong>{d.slots.filled}</strong> / {d.slots.used} emplacements avec une photo · {pct} %</p>
   {d.slotsByPage.filter(x=>x.total>0&&x.filled<x.total).length>0&&<ul className="dash-bars">
    {d.slotsByPage.filter(x=>x.total>0&&x.filled<x.total).sort((a,b)=>(b.total-b.filled)-(a.total-a.filled)).slice(0,4).map(x=><li key={x.key}><span>{x.label}</span><i aria-hidden="true"><b style={{width:(x.total?Math.round(x.filled/x.total*100):0)+'%'}}/></i><span className="note">{x.filled}/{x.total}</span></li>)}
   </ul>}
   <div className="dash-foot"><span/><button type="button" className="btn line" onClick={()=>onTab('ph')}>Voir les emplacements</button></div>
  </section>}
 </div>

 <section className="dash-card dash-activity" aria-labelledby="dash-act">
  <header className="dash-card-head"><h2 id="dash-act">Activité récente</h2></header>
  {d.activity.length?<ul className="dash-list compact cols-2">{d.activity.slice(0,6).map(a=><li key={a.id}><div><strong>{a.label||ACT[a.action]||a.action}</strong><span className="note">{ACT[a.action]||a.action}{a.user_email?' · '+a.user_email.split('@')[0]:''} · {dt(a.created_at)}</span></div></li>)}</ul>:<p className="note">Aucune activité pour le moment.</p>}
 </section>
 </div>);
}
