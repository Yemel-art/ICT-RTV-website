/* Rapports (v1.6, lot 3) : trois indicateurs volontairement séparés — présence active,
   régularité et productivité — sur 7 ou 30 jours. Aucune note globale, tout est calculé côté serveur
   (jour local Africa/Douala) depuis la table contributions. */
import {useEffect,useState} from 'react';
import {call,errMsg,frDate,initial,type Pole} from './teamShared';
import {PRESENCE_STATUS,type PresenceStatus} from './presenceShared';

type Me={id:number;email:string;displayName:string;role:'admin'|'intern'};
type Row={
 id:number;displayName:string;pole:Pole|null;role:'admin'|'intern';
 presence:{activeDays:number;points:number;declaredDays:number;todayStatus:PresenceStatus;activeToday:boolean};
 regularity:{activeDays:number;days:number;rate:number;currentStreak:number;longestStreak:number};
 productivity:{published:number;submitted:number;created:number;updated:number;media:number;tasksDone:number;comments:number;deliverables:number};
};
type Report={period:'week'|'month';from:string;to:string;days:number;members:Row[];team:{members:number;activeToday:number;membersActive:number;activeDaysUnion:number;totalPoints:number;productivity:Row['productivity']}};

const pct=(n:number,d:number)=>d?Math.round(n/d*100):0;

export default function Reports({me}:{me:Me|null}){
 const [period,setPeriod]=useState<'week'|'month'>('week');
 const [data,setData]=useState<Report|null>(null),[loading,setLoading]=useState(true),[err,setErr]=useState('');
 useEffect(()=>{let live=true;setLoading(true);call<Report>('/api/admin/reports?period='+period).then(r=>{if(live){setData(r);setErr('')}}).catch(x=>{if(live)setErr(errMsg(x))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[period]);
 const mems=data?.members||[];
 const meRow=(id:number)=>id===me?.id;
 return(<div className="team-page rp-page">
  <header className="page-head">
   <div><p className="label">Espace de travail</p><h1>Rapports</h1>
    <p className="note">Trois indicateurs séparés, sans note globale : la présence active dit si un membre a contribué, la régularité mesure la constance, la productivité compte les livrables. Jour local Africa/Douala.</p></div>
  </header>
  <div className="tabs" role="tablist" aria-label="Période du rapport">
   <button type="button" role="tab" aria-selected={period==='week'} aria-pressed={period==='week'} onClick={()=>setPeriod('week')}>7 derniers jours</button>
   <button type="button" role="tab" aria-selected={period==='month'} aria-pressed={period==='month'} onClick={()=>setPeriod('month')}>30 derniers jours</button>
  </div>
  {err&&<p className="err" role="alert">{err}</p>}
  {loading&&!data?<p role="status">Chargement…</p>:!data?null:<>
   <p className="note rp-range">Période : {frDate(data.from)} → {frDate(data.to)} ({data.days} jours) · {data.team.membersActive} membre{data.team.membersActive>1?'s':''} actif{data.team.membersActive>1?'s':''} sur {data.team.members} · {data.team.activeToday} actif{data.team.activeToday>1?'s':''} aujourd’hui · {data.team.activeDaysUnion} jour{data.team.activeDaysUnion>1?'s':''} d’activité collective.</p>

   <section className="rp-block" aria-labelledby="rp-presence">
    <header><h2 id="rp-presence">Présence active</h2><p className="note">Au moins une contribution dans la journée : travail enregistré sur le site ou activité déclarée.</p></header>
    <div className="tk-listwrap"><table className="tk-table rp-table">
     <thead><tr><th scope="col">Membre</th><th scope="col">Aujourd’hui</th><th scope="col">Jours actifs</th><th scope="col">Jours avec activité déclarée</th><th scope="col">Points d’activité</th></tr></thead>
     <tbody>{mems.map(m=><tr key={m.id} className={meRow(m.id)?'is-me':undefined}>
      <th scope="row"><span className="rp-who"><span className="avatar sm" aria-hidden="true">{initial(m.displayName)}</span>{m.displayName}{meRow(m.id)&&<span className="tag">vous</span>}</span></th>
      <td><span className={'pr-status is-'+m.presence.todayStatus}>{PRESENCE_STATUS[m.presence.todayStatus]}</span></td>
      <td>{m.presence.activeDays}</td>
      <td>{m.presence.declaredDays}</td>
      <td>{m.presence.points}</td>
     </tr>)}</tbody>
    </table></div>
   </section>

   <section className="rp-block" aria-labelledby="rp-reg">
    <header><h2 id="rp-reg">Régularité</h2><p className="note">Jours actifs rapportés à la période et séries de jours consécutifs (tous historiques confondus pour les séries).</p></header>
    <div className="tk-listwrap"><table className="tk-table rp-table">
     <thead><tr><th scope="col">Membre</th><th scope="col">Jours actifs / période</th><th scope="col">Taux</th><th scope="col">Série en cours</th><th scope="col">Meilleure série</th></tr></thead>
     <tbody>{mems.map(m=><tr key={m.id} className={meRow(m.id)?'is-me':undefined}>
      <th scope="row"><span className="rp-who"><span className="avatar sm" aria-hidden="true">{initial(m.displayName)}</span>{m.displayName}{meRow(m.id)&&<span className="tag">vous</span>}</span></th>
      <td>{m.regularity.activeDays} / {m.regularity.days}</td>
      <td><span className="rp-rate"><i aria-hidden="true"><b style={{width:pct(m.regularity.activeDays,m.regularity.days)+'%'}}/></i><span className="note">{m.regularity.rate} %</span></span></td>
      <td>{m.regularity.currentStreak} j</td>
      <td>{m.regularity.longestStreak} j</td>
     </tr>)}</tbody>
    </table></div>
   </section>

   <section className="rp-block" aria-labelledby="rp-prod">
    <header><h2 id="rp-prod">Productivité</h2><p className="note">Livrables produits sur la période : articles publiés, médias livrés, tâches terminées (et détail des contenus soumis, créés ou modifiés, commentaires).</p></header>
    <div className="tk-listwrap"><table className="tk-table rp-table">
     <thead><tr><th scope="col">Membre</th><th scope="col">Articles publiés</th><th scope="col">Contenus soumis</th><th scope="col">Médias livrés</th><th scope="col">Tâches terminées</th><th scope="col">Total livrables</th><th scope="col">Commentaires</th></tr></thead>
     <tbody>{mems.map(m=><tr key={m.id} className={meRow(m.id)?'is-me':undefined}>
      <th scope="row"><span className="rp-who"><span className="avatar sm" aria-hidden="true">{initial(m.displayName)}</span>{m.displayName}{meRow(m.id)&&<span className="tag">vous</span>}</span></th>
      <td>{m.productivity.published}</td><td>{m.productivity.submitted}</td><td>{m.productivity.media}</td><td>{m.productivity.tasksDone}</td>
      <td><strong>{m.productivity.deliverables}</strong></td><td>{m.productivity.comments}</td>
     </tr>)}
     <tr className="rp-total"><th scope="row">Total équipe</th><td>{data.team.productivity.published}</td><td>{data.team.productivity.submitted}</td><td>{data.team.productivity.media}</td><td>{data.team.productivity.tasksDone}</td><td><strong>{data.team.productivity.deliverables}</strong></td><td>{data.team.productivity.comments}</td></tr>
     </tbody>
    </table></div>
   </section>
  </>}
 </div>);
}
