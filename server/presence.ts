/* ICT.RTV — Espace équipe (v1.6, lot 3) : présence façon GitHub, activités déclarées et rapports.
   - Une contribution = une action réelle (contenu créé/modifié/soumis/publié, média livré, tâche terminée,
     commentaire de travail) ou une activité déclarée (enquête, interview, tournage…).
   - Jour local Africa/Douala (AAAA-MM-JJ). Un jour est actif dès qu'il porte au moins une contribution.
   - Anti-doublon : (user_id, type, ref_type, ref_id, day) unique ; plafonds journaliers : commentaires 3/j,
     activités déclarées 2/j (les suivantes restent enregistrées et visibles, sans point supplémentaire).
   - Les trois indicateurs (présence active, régularité, productivité) sont calculés séparément, sans note globale.
   - Les routes vivent sous /api/admin/... : session et CSRF déjà vérifiés par le preHandler de index.ts.
     Lecture présence/rapports : toute l'équipe connectée. Export CSV, suppression d'activité déclarée et
     recalcul de l'historique : Direction (admin) uniquement. */
import {db} from './db';
import {userOf,userById,displayName,requireAdmin,logActivity,nowIso} from './authz';

const S=(v:unknown,max=500)=>String(v??'').trim().slice(0,max);
const intOrNull=(v:unknown):number|null=>{const n=Number(v);return Number.isInteger(n)&&n>0?n:null};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const doualaTime=(iso:string)=>{const d=new Date(iso);if(isNaN(d.getTime()))return '';try{return new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Douala',hour:'2-digit',minute:'2-digit'}).format(d)}catch{return ''}};
/* Jour local Africa/Douala d'un horodatage ISO. */
export const doualaDay=(iso:string)=>{const d=new Date(iso);if(isNaN(d.getTime()))return today();return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)};
const dateOk=(s:string)=>{if(!s)return true;const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)return false;const d=new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3])));return d.getUTCFullYear()===Number(m[1])&&d.getUTCMonth()===Number(m[2])-1&&d.getUTCDate()===Number(m[3])};
const addDays=(day:string,n:number)=>{const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};

const POLES:Record<string,string>={direction:'Direction',redaction:'Rédaction',production:'Production',design:'Design',communication:'Communication'};

export const CONTRIB_TYPES=['item_created','item_updated','item_submitted','item_published','media_added','task_done','task_commented','declared'] as const;
export type ContributionType=typeof CONTRIB_TYPES[number];
export const POINTS:Record<ContributionType,number>={
 item_created:1,item_updated:1,item_submitted:2,item_published:3,media_added:2,task_done:2,task_commented:1,declared:1,
};
/* Plafonds journaliers par membre et par type (tous contenus/tâches confondus). */
export const DAILY_CAPS:Partial<Record<ContributionType,number>>={task_commented:3,declared:2};
const TYPE_LABELS:Record<string,string>={
 item_created:'Création de contenu',item_updated:'Modification de contenu',item_submitted:'Envoi à validation',item_published:'Publication',
 media_added:'Média livré',task_done:'Tâche terminée',task_commented:'Commentaire de travail',declared:'Activité déclarée',
};

export const ACTIVITY_TYPES=['enquete','interview','tournage','montage','graphisme','recherche','reunion','autre'] as const;
export type ActivityType=typeof ACTIVITY_TYPES[number];
const ACTIVITY_LABELS:Record<string,string>={enquete:'Enquête terrain',interview:'Interview',tournage:'Tournage',montage:'Montage',graphisme:'Graphisme',recherche:'Recherche',reunion:'Réunion',autre:'Autre'};
const MAX_BACKDAYS=7;

/* Niveau de la heatmap (0 à 4) selon les points du jour, seuils fixes : 1–2, 3–4, 5–7, 8+. */
const levelOf=(pts:number)=>pts<=0?0:pts<3?1:pts<5?2:pts<8?3:4;

/* Ajoute une contribution (jamais bloquant : une erreur est journalisée et renvoie null).
   Renvoie l'id créé, ou null si doublon / plafond atteint / paramètres invalides. */
export function addContribution(userId:number|null|undefined,type:ContributionType,refType:string,refId:number,opts:{at?:string;day?:string;source?:'auto'|'declare';label?:string}={}):number|null{
 try{
  const uid=Number(userId);if(!Number.isInteger(uid)||uid<=0)return null;
  const weight=POINTS[type];if(!weight)return null;
  const at=opts.at||nowIso();const day=opts.day||doualaDay(at);if(!dateOk(day))return null;
  const cap=DAILY_CAPS[type];
  if(cap){
   const n=Number((db.prepare('SELECT COUNT(*) n FROM contributions WHERE user_id=? AND type=? AND day=?').get(uid,type,day) as any)?.n||0);
   if(n>=cap)return null;
  }
  const source=opts.source==='declare'?'declare':'auto';
  const label=S(opts.label,200)||null;
  const r=db.prepare('INSERT OR IGNORE INTO contributions(user_id,type,source,ref_type,ref_id,weight,day,label,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
   .run(uid,type,source,S(refType,40)||'other',Math.max(0,Number(refId)||0),weight,day,label,at);
  return r.changes?Number(r.lastInsertRowid):null;
 }catch(e){console.error('contribution failed',type,(e as Error).message);return null}
}

/* ---- Rattrapage / recalcul depuis activity_log, item_history et declared_activities ---- */
function recomputeAll():{count:number}{
 const run=db.transaction(()=>{
  db.prepare('DELETE FROM contributions').run();
  const users=new Set<number>((db.prepare('SELECT id FROM admin_users').all() as any[]).map(r=>Number(r.id)));
  const itemById=db.prepare('SELECT id,type,created_by FROM items WHERE id=?');
  const add=(uid:number|null|undefined,type:ContributionType,refType:string,refId:number,at:string,label:string|null|undefined,day?:string,source?:'auto'|'declare')=>{
   if(!uid||!users.has(Number(uid)))return;addContribution(uid,type,refType,refId,{at,day:day||doualaDay(at),label:label||undefined,source:source||'auto'});
  };
  const logs=db.prepare('SELECT * FROM activity_log ORDER BY created_at ASC,id ASC').all() as any[];
  for(const l of logs){
   if(!l.user_id||!l.created_at)continue;
   const uid=Number(l.user_id),at=String(l.created_at),label=l.label?String(l.label):null,refType=S(l.entity_type,40)||'other',refId=Number(l.entity_id)||0;
   let details:any={};try{details=JSON.parse(l.details||'{}')||{}}catch{}
   switch(l.action){
    case 'item.created':add(uid,'item_created',refType,refId,at,label);break;
    case 'item.updated':case 'item.revised':add(uid,'item_updated',refType,refId,at,label);break;
    case 'item.submitted':add(uid,'item_submitted',refType,refId,at,label);break;
    case 'item.published':{const it=itemById.get(refId) as any;add(it?.created_by?Number(it.created_by):uid,'item_published',refType,refId,at,label);break}
    case 'media.uploaded':add(uid,'media_added',refType||'media',refId,at,label);break;
    case 'task.completed':add(uid,'task_done',refType||'task',refId,at,label);break;
    case 'task.status':if(details.to==='done'||details.status==='done')add(uid,'task_done',refType||'task',refId,at,label);break;
    case 'task.comment':add(uid,'task_commented',refType||'task',refId,at,label);break;
   }
  }
  /* item_history : complète les événements absents de activity_log (l'anti-doublon ignore les doublons). */
  const hist=db.prepare('SELECT * FROM item_history ORDER BY created_at ASC,id ASC').all() as any[];
  for(const h of hist){
   if(!h.user_id||!h.created_at)continue;
   const it=itemById.get(h.item_id) as any,refType=it?.type?String(it.type):'item',refId=Number(h.item_id)||0,at=String(h.created_at),uid=Number(h.user_id);
   if(h.action==='created')add(uid,'item_created',refType,refId,at,null);
   else if(h.action==='submitted')add(uid,'item_submitted',refType,refId,at,null);
   else if(h.action==='revised')add(uid,'item_updated',refType,refId,at,null);
   else if(h.action==='published')add(it?.created_by?Number(it.created_by):uid,'item_published',refType,refId,at,null);
  }
  const acts=db.prepare('SELECT * FROM declared_activities ORDER BY created_at ASC,id ASC').all() as any[];
  for(const a of acts){
   add(a.user_id,'declared','activity',Number(a.id),String(a.created_at),`${ACTIVITY_LABELS[a.type]||'Activité'} — ${a.label}`,a.day,'declare');
  }
  return Number((db.prepare('SELECT COUNT(*) n FROM contributions').get() as any)?.n||0);
 });
 return {count:run()};
}

const memberList=()=>(db.prepare("SELECT id,email,display_name,pole,role FROM admin_users ORDER BY CASE COALESCE(pole,'zzz') WHEN 'direction' THEN 0 WHEN 'redaction' THEN 1 WHEN 'production' THEN 2 WHEN 'design' THEN 3 WHEN 'communication' THEN 4 ELSE 5 END, display_name COLLATE NOCASE, email").all() as any[])
 .map(r=>({id:Number(r.id),displayName:displayName({email:r.email,display_name:r.display_name}),pole:r.pole&&POLES[r.pole]?r.pole:null,role:r.role==='admin'?'admin':'intern'}));

function readRange(q:any,defaultSpan=371,maxSpan=732):{from:string;to:string}|{error:string}{
 const t=today();const toRaw=S(q?.to,10)||t;if(!dateOk(toRaw))return {error:'range'};
 let fromRaw=S(q?.from,10);
 if(!fromRaw)return {from:addDays(toRaw,-(Math.max(1,defaultSpan)-1)),to:toRaw};
 if(!dateOk(fromRaw))return {error:'range'};
 if(fromRaw>toRaw)return {error:'range'};
 const span=Math.round((Date.parse(toRaw+'T00:00:00Z')-Date.parse(fromRaw+'T00:00:00Z'))/86400000)+1;
 if(span>maxSpan)return {error:'range'};
 return {from:fromRaw,to:toRaw};
}

/* Série en cours (jours consécutifs actifs se terminant à upTo, ou la veille si upTo n'est pas encore actif) et meilleure série. */
function streaks(active:Set<string>,upTo:string){
 let currentStreak=0;let d=active.has(upTo)?upTo:addDays(upTo,-1);
 while(active.has(d)){currentStreak++;d=addDays(d,-1)}
 const sorted=[...active].sort();let longestStreak=0,run=0,prev='';
 for(const day of sorted){if(prev&&addDays(prev,1)===day)run++;else run=1;if(run>longestStreak)longestStreak=run;prev=day}
 return {currentStreak,longestStreak};
}

const contribDto=(r:any)=>({
 id:Number(r.id),userId:Number(r.user_id),author:displayName({email:r.email,display_name:r.display_name}),
 type:r.type,typeLabel:TYPE_LABELS[r.type]||r.type,source:r.source==='declare'?'declare':'auto',
 refType:r.ref_type||null,refId:Number(r.ref_id)||0,label:r.label||'',points:Number(r.weight)||0,day:r.day,createdAt:r.created_at,
});
const activityDto=(r:any)=>({
 id:Number(r.id),userId:Number(r.user_id),author:displayName({email:r.email,display_name:r.display_name}),
 type:r.type,typeLabel:ACTIVITY_LABELS[r.type]||r.type,label:r.label,projectId:r.project_id||null,projectName:r.project_name||null,
 note:r.note||'',day:r.day,createdAt:r.created_at,
});

const ACTIVITY_SELECT="SELECT da.*,a.email,a.display_name,p.name project_name FROM declared_activities da LEFT JOIN admin_users a ON a.id=da.user_id LEFT JOIN projects p ON p.id=da.project_id";
const activityById=(id:number)=>activityDto(db.prepare(`${ACTIVITY_SELECT} WHERE da.id=?`).get(id) as any);

/* Résumé présence pour le tableau de bord (jour du membre + équipe active aujourd'hui). */
export function presenceOverview(userId:number){
 const t=today();
 const mine=db.prepare('SELECT source,weight FROM contributions WHERE user_id=? AND day=?').all(userId,t) as any[];
 const hasAuto=mine.some(x=>x.source!=='declare'),hasDecl=mine.some(x=>x.source==='declare');
 const todayStatus=!mine.length?'inactive':hasAuto?'active':'declared';
 const todayPoints=mine.reduce((s,x)=>s+Number(x.weight||0),0);
 const days30=new Set((db.prepare('SELECT DISTINCT day FROM contributions WHERE user_id=? AND day>=? AND day<=?').all(userId,addDays(t,-29),t) as any[]).map(x=>x.day));
 const allDays=new Set((db.prepare('SELECT DISTINCT day FROM contributions WHERE user_id=?').all(userId) as any[]).map(x=>x.day));
 const st=streaks(allDays,t);
 const activeUsers=(db.prepare('SELECT DISTINCT a.id,a.email,a.display_name FROM contributions c JOIN admin_users a ON a.id=c.user_id WHERE c.day=? ORDER BY a.display_name COLLATE NOCASE,a.email').all(t) as any[])
  .map(r=>({id:Number(r.id),displayName:displayName({email:r.email,display_name:r.display_name})}));
 const totalMembers=Number((db.prepare('SELECT COUNT(*) n FROM admin_users').get() as any)?.n||0);
 return {
  presence:{todayStatus,todayPoints,activeDays30:days30.size,currentStreak:st.currentStreak},
  teamPresence:{activeToday:activeUsers.length,totalMembers,activeUsers:activeUsers.slice(0,12)},
 };
}

const csvCell=(v:unknown)=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[";\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};

export function registerPresence(app:any){
 /* Rattrapage historique unique : reconstruit les contributions depuis les journaux existants. */
 try{
  const done=db.prepare("SELECT 1 FROM schema_migrations WHERE version='l3_presence_backfill'").get();
  if(!done){recomputeAll();db.prepare("INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES('l3_presence_backfill',?)").run(nowIso())}
 }catch(e){console.error('presence backfill failed',(e as Error).message)}

 /* ---------- Présence : heatmap, résumé, dernières contributions, activités déclarées ---------- */
 app.get('/api/admin/presence',async(req:any,reply:any)=>{
  const u=userOf(req)!;const q=(req.query??{}) as any;
  const range=readRange(q);if('error' in range)return reply.code(400).send({error:range.error});
  const {from,to}=range;
  const raw=S(q.userId,20)||'me';
  let scope:'me'|'user'|'team'='me',userId:number|null=u.id;
  if(raw==='all'||raw==='team'||raw==='0'){scope='team';userId=null}
  else if(raw!=='me'){const id=Number(raw);if(!Number.isInteger(id)||!userById(id))return reply.code(400).send({error:'user'});scope=id===u.id?'me':'user';userId=id}
  const where=userId!==null?'day>=? AND day<=? AND user_id=?':'day>=? AND day<=?';
  const params=userId!==null?[from,to,userId]:[from,to];
  const rows=db.prepare(`SELECT c.*,a.email,a.display_name FROM contributions c LEFT JOIN admin_users a ON a.id=c.user_id WHERE ${where} ORDER BY c.created_at DESC,c.id DESC`).all(...params) as any[];
  const byDay=new Map<string,{points:number;count:number;declared:boolean;auto:boolean}>();
  for(const r of rows){const e=byDay.get(r.day)||{points:0,count:0,declared:false,auto:false};e.points+=Number(r.weight||0);e.count++;if(r.source==='declare')e.declared=true;else e.auto=true;byDay.set(r.day,e)}
  const days:{day:string;points:number;count:number;level:number;declared:boolean;auto:boolean}[]=[];
  for(let d=from;d<=to;d=addDays(d,1)){const e=byDay.get(d);const points=e?.points||0;days.push({day:d,points,count:e?.count||0,level:levelOf(points),declared:!!e?.declared,auto:!!e?.auto})}
  const allActive=new Set<string>((userId!==null?db.prepare('SELECT DISTINCT day FROM contributions WHERE user_id=?').all(userId):db.prepare('SELECT DISTINCT day FROM contributions').all()).map((x:any)=>x.day));
  const st=streaks(allActive,to);
  const t=today();
  const todayRows=userId!==null?db.prepare('SELECT source,weight FROM contributions WHERE user_id=? AND day=?').all(userId,t):db.prepare('SELECT source,weight FROM contributions WHERE day=?').all(t);
  const hasAuto=(todayRows as any[]).some(x=>x.source!=='declare'),hasDecl=(todayRows as any[]).some(x=>x.source==='declare');
  const summary={
   activeDays:days.filter(x=>x.count>0).length,totalPoints:rows.reduce((s:number,r:any)=>s+Number(r.weight||0),0),declaredDays:days.filter(x=>x.declared).length,
   currentStreak:st.currentStreak,longestStreak:st.longestStreak,
   todayStatus:!todayRows.length?'inactive':hasAuto?'active':'declared',todayPoints:(todayRows as any[]).reduce((s:number,x:any)=>s+Number(x.weight||0),0),
  };
  const actRows=db.prepare(`${ACTIVITY_SELECT} WHERE da.day>=? AND da.day<=?${userId!==null?' AND da.user_id=?':''} ORDER BY da.day DESC,da.created_at DESC,da.id DESC LIMIT 200`).all(...(userId!==null?[from,to,userId]:[from,to])) as any[];
  return {
   scope,userId,from,to,days,summary,
   recent:rows.slice(0,30).map(contribDto),
   activities:actRows.map(activityDto),
   members:memberList(),
   rules:{points:POINTS,caps:DAILY_CAPS,activityTypes:ACTIVITY_TYPES,activityLabels:ACTIVITY_LABELS,typeLabels:TYPE_LABELS},
  };
 });

 /* ---------- Activités déclarées ---------- */
 app.get('/api/admin/activities',async(req:any,reply:any)=>{
  const u=userOf(req)!;const q=(req.query??{}) as any;
  const range=readRange(q,30,366);if('error' in range)return reply.code(400).send({error:range.error});
  const raw=S(q.userId,20)||'me';let userId:number|null=u.id;
  if(raw==='all'||raw==='team'||raw==='0')userId=null;
  else if(raw!=='me'){const id=Number(raw);if(!Number.isInteger(id)||!userById(id))return reply.code(400).send({error:'user'});userId=id}
  const rows=db.prepare(`${ACTIVITY_SELECT} WHERE da.day>=? AND da.day<=?${userId!==null?' AND da.user_id=?':''} ORDER BY da.day DESC,da.created_at DESC,da.id DESC LIMIT 200`).all(...(userId!==null?[range.from,range.to,userId]:[range.from,range.to])) as any[];
  return rows.map(activityDto);
 });
 app.post('/api/admin/activities',async(req:any,reply:any)=>{
  const u=userOf(req)!,b=(req.body??{}) as any;
  const type=S(b.type,20);if(!ACTIVITY_TYPES.includes(type as ActivityType))return reply.code(400).send({error:'type'});
  const label=S(b.label,160);if(label.length<2)return reply.code(400).send({error:'label'});
  const note=S(b.note,1000)||null;
  const projectId=intOrNull(b.projectId);
  if(projectId){const p=db.prepare('SELECT id,status FROM projects WHERE id=?').get(projectId) as any;if(!p)return reply.code(400).send({error:'project'});if(p.status==='archived')return reply.code(400).send({error:'project_archived'})}
  const t=today(),day=S(b.day,10)||t;
  if(!dateOk(day))return reply.code(400).send({error:'day'});
  if(day>t)return reply.code(400).send({error:'future'});
  if(day<addDays(t,-MAX_BACKDAYS))return reply.code(400).send({error:'too_old'});
  let userId=u.id;
  if(b.userId!==undefined&&b.userId!==null&&b.userId!==''&&Number(b.userId)!==u.id){if(!requireAdmin(req,reply))return;const id=Number(b.userId);if(!Number.isInteger(id)||!userById(id))return reply.code(400).send({error:'user'});userId=id}
  const now=nowIso();
  const r=db.prepare('INSERT INTO declared_activities(user_id,type,label,project_id,note,day,created_at) VALUES(?,?,?,?,?,?,?)').run(userId,type,label,projectId,note,day,now);
  const id=Number(r.lastInsertRowid);
  addContribution(userId,'declared','activity',id,{at:now,day,source:'declare',label:`${ACTIVITY_LABELS[type]} — ${label}`});
  logActivity(u,'activity.declared','activity',id,label,{type,day,userId});
  return activityById(id);
 });
 app.delete('/api/admin/activities/:id',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const id=Number((req.params as any).id),a=db.prepare('SELECT * FROM declared_activities WHERE id=?').get(id) as any;if(!a)return reply.code(404).send({error:'notfound'});
  db.transaction(()=>{db.prepare("DELETE FROM contributions WHERE source='declare' AND ref_type='activity' AND ref_id=?").run(id);db.prepare('DELETE FROM declared_activities WHERE id=?').run(id)})();
  logActivity(userOf(req),'activity.deleted','activity',id,a.label,{type:a.type,day:a.day,userId:a.user_id});
  return {ok:true};
 });

 /* ---------- Rapports : 3 indicateurs séparés (présence active / régularité / productivité) ---------- */
 app.get('/api/admin/reports',async(req:any)=>{
  const q=(req.query??{}) as any;const period=S(q.period,10)==='month'?'month':'week';
  const daysCount=period==='month'?30:7;const to=today(),from=addDays(to,-(daysCount-1));
  const members=memberList();
  const mems=members.map(m=>{
   const rows=db.prepare('SELECT day,type,weight,source FROM contributions WHERE user_id=? AND day>=? AND day<=?').all(m.id,from,to) as any[];
   const daySet=new Set<string>();const byDay=new Map<string,{points:number}>();
   const countType:Record<string,number>={};for(const t of CONTRIB_TYPES)countType[t]=0;
   for(const r of rows){daySet.add(r.day);const e=byDay.get(r.day)||{points:0};e.points+=Number(r.weight||0);byDay.set(r.day,e);countType[r.type]=(countType[r.type]||0)+1}
   const todayRows=rows.filter(r=>r.day===to);const hasAuto=todayRows.some(r=>r.source!=='declare'),hasDecl=todayRows.some(r=>r.source==='declare');
   const todayStatus=!todayRows.length?'inactive':hasAuto?'active':'declared';
   const allDays=new Set<string>((db.prepare('SELECT DISTINCT day FROM contributions WHERE user_id=?').all(m.id) as any[]).map(x=>x.day));
   const st=streaks(allDays,to);
   const declaredDays=new Set((db.prepare('SELECT DISTINCT day FROM declared_activities WHERE user_id=? AND day>=? AND day<=?').all(m.id,from,to) as any[]).map(x=>x.day)).size;
   const activeDays=daySet.size;
   const prod={published:countType.item_published,submitted:countType.item_submitted,created:countType.item_created,updated:countType.item_updated,media:countType.media_added,tasksDone:countType.task_done,comments:countType.task_commented};
   return {
    ...m,
    presence:{activeDays,points:rows.reduce((s:number,r:any)=>s+Number(r.weight||0),0),declaredDays,todayStatus,activeToday:todayRows.length>0},
    regularity:{activeDays,days:daysCount,rate:Math.round(activeDays/daysCount*100),currentStreak:st.currentStreak,longestStreak:st.longestStreak},
    productivity:{...prod,deliverables:prod.published+prod.media+prod.tasksDone},
   };
  });
  const sumP=(k:string)=>mems.reduce((s,m)=>s+Number((m.productivity as any)[k]||0),0);
  const teamActiveDays=new Set((db.prepare('SELECT DISTINCT day FROM contributions WHERE day>=? AND day<=?').all(from,to) as any[]).map(x=>x.day)).size;
  return {
   period,from,to,days:daysCount,members:mems,
   team:{
    members:members.length,activeToday:mems.filter(m=>m.presence.activeToday).length,membersActive:mems.filter(m=>m.presence.activeDays>0).length,
    activeDaysUnion:teamActiveDays,totalPoints:mems.reduce((s,m)=>s+m.presence.points,0),
    productivity:{published:sumP('published'),submitted:sumP('submitted'),created:sumP('created'),updated:sumP('updated'),media:sumP('media'),tasksDone:sumP('tasksDone'),comments:sumP('comments'),deliverables:sumP('deliverables')},
   },
   typeLabels:TYPE_LABELS,
  };
 });

 /* ---------- Export CSV (Direction uniquement) ---------- */
 app.get('/api/admin/presence/export.csv',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const caller=userOf(req)!,q=(req.query??{}) as any;const range=readRange(q,371,732);if('error' in range)return reply.code(400).send({error:range.error});
  const {from,to}=range;let where='c.day>=? AND c.day<=?';const params:unknown[]=[from,to];
  const raw=S(q.userId,20)||'all';
  if(raw==='me'){where+=' AND c.user_id=?';params.push(caller.id)}
  else if(raw!=='all'&&raw!=='team'&&raw!=='0'){const id=Number(raw);if(!Number.isInteger(id)||!userById(id))return reply.code(400).send({error:'user'});where+=' AND c.user_id=?';params.push(id)}
  const rows=db.prepare(`SELECT c.*,a.email,a.display_name,a.pole FROM contributions c LEFT JOIN admin_users a ON a.id=c.user_id WHERE ${where} ORDER BY c.day ASC,c.created_at ASC,c.id ASC`).all(...params) as any[];
  const lines=['Date;Membre;Pôle;Type;Libellé;Points;Source;Heure'];
  for(const r of rows){
   lines.push([r.day,displayName({email:r.email,display_name:r.display_name}),r.pole&&POLES[r.pole]?POLES[r.pole]:'',TYPE_LABELS[r.type]||r.type,r.label||'',r.weight,r.source==='declare'?'Déclaré':'Auto',doualaTime(r.created_at)].map(csvCell).join(';'));
  }
  const csv='\uFEFF'+lines.join('\r\n')+'\r\n';
  return reply.header('Content-Type','text/csv; charset=utf-8').header('Content-Disposition',`attachment; filename="presence-ictrtv-${from}_${to}.csv"`).send(csv);
 });

 /* ---------- Recalcul de l'historique (Direction uniquement) ---------- */
 app.post('/api/admin/contributions/recompute',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const res=recomputeAll();
  logActivity(userOf(req),'contributions.recomputed','contributions',null,null,{count:res.count});
  return {ok:true,count:res.count};
 });
}
