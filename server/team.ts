/* ICT.RTV — Espace équipe (v1.5) : annuaire/pôles + projets, productions & tâches.
   Toutes les routes vivent sous /api/admin/... : le preHandler de index.ts vérifie déjà la session et le CSRF.
   Droits contrôlés ici :
   - projets (création, modification, archivage, suppression) : Direction (admin) uniquement ;
   - tâches, commentaires, checklist : toute l'équipe connectée ; suppression d'une tâche : son créateur ou Direction ;
   - annuaire : lecture par l'équipe, modification des profils des autres : Direction. */
import {db} from './db';
import {userOf,displayName,requireAdmin,logActivity,nowIso} from './authz';
import {addContribution} from './presence';

const S=(v:unknown,max=500)=>String(v??'').trim().slice(0,max);
/* Jour local Africa/Douala (AAAA-MM-JJ) : sert aux échéances en retard et aux filtres. */
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala'}).format(new Date());
/* AAAA-MM-JJ strict : la date doit exister au calendrier (refuse 2026-13-99). */
const dateOk=(s:string)=>{if(!s)return true;const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)return false;const d=new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3])));return d.getUTCFullYear()===Number(m[1])&&d.getUTCMonth()===Number(m[2])-1&&d.getUTCDate()===Number(m[3])};
const urlOk=(s:string)=>!s||/^https?:\/\/\S+$/i.test(s);
const intOrNull=(v:unknown):number|null=>{const n=Number(v);return Number.isInteger(n)&&n>0?n:null};

const POLES:Record<string,string>={direction:'Direction',redaction:'Rédaction',production:'Production',design:'Design',communication:'Communication'};
const CATEGORIES:Record<string,string>={redaction:'Rédaction',video:'Vidéo',design:'Design',communication:'Communication',autre:'Autre'};
const TASK_STATUSES:Record<string,string>={todo:'À faire',doing:'En cours',review:'À relire',done:'Terminé'};
const PRIORITIES:Record<string,string>={low:'Basse',normal:'Normale',high:'Haute',urgent:'Urgente'};
const PROJECT_STATUSES:Record<string,string>={active:'Actif',paused:'En pause',archived:'Archivé'};

const cleanPole=(v:unknown):string|null|undefined=>{const s=S(v,30);if(!s)return null;return Object.hasOwn(POLES,s)?s:undefined};
const cleanOptional=(v:unknown,max:number)=>S(v,max)||null;

/* ---- Annuaire / profils ---- */
type TeamRow={id:number;email:string;role:string;display_name:string|null;pole:string|null;job_title:string|null;discord_user_id:string|null;discord_username:string|null;created_at:string};
const TEAM_COLS='id,email,role,display_name,pole,job_title,discord_user_id,discord_username,created_at';
const teamDto=(r:TeamRow)=>({
 id:r.id,email:r.email,role:r.role==='intern'?'intern':'admin',displayName:displayName(r),
 pole:r.pole&&POLES[r.pole]?r.pole:null,jobTitle:r.job_title||null,
 discordUserId:r.discord_user_id||null,discordUsername:r.discord_username||null,createdAt:r.created_at
});
const teamUser=(id:number)=>teamDto(db.prepare(`SELECT ${TEAM_COLS} FROM admin_users WHERE id=?`).get(id) as TeamRow);
const validUser=(id:number|null)=>!id||!!db.prepare('SELECT 1 FROM admin_users WHERE id=?').get(id);

type Prof={sets:string[];vals:unknown[]};
function profileUpdates(b:any):Prof|{error:string}|null{
 const sets:string[]=[],vals:unknown[]=[];
 if('pole' in b){const p=cleanPole(b.pole);if(p===undefined)return {error:'pole'};sets.push('pole=?');vals.push(p)}
 if('jobTitle' in b){sets.push('job_title=?');vals.push(cleanOptional(b.jobTitle,80))}
 if('discordUsername' in b){sets.push('discord_username=?');vals.push(cleanOptional(b.discordUsername,80))}
 if('discordUserId' in b){const d=cleanOptional(b.discordUserId,40);if(d&&!/^\d{5,30}$/.test(d))return {error:'discord'};sets.push('discord_user_id=?');vals.push(d)}
 return sets.length?{sets,vals}:null;
}

/* ---- Projets ---- */
function projectRow(r:any){
 const stats=(db.prepare("SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN status='done' THEN 1 ELSE 0 END),0) done,COALESCE(SUM(CASE WHEN status<>'done' AND due_date IS NOT NULL AND due_date<? THEN 1 ELSE 0 END),0) late FROM tasks WHERE project_id=?").get(today(),r.id) as any)||{};
 const owner=r.owner_id?teamUser(r.owner_id):null;
 return {id:r.id,name:r.name,slug:r.slug,client:r.client||'',category:CATEGORIES[r.category]?r.category:'autre',description:r.description||'',status:PROJECT_STATUSES[r.status]?r.status:'active',ownerId:r.owner_id||null,owner,dueDate:r.due_date||null,driveUrl:r.drive_url||null,discordThreadId:r.discord_thread_id||null,createdBy:r.created_by||null,archivedAt:r.archived_at||null,createdAt:r.created_at,updatedAt:r.updated_at,stats:{total:Number(stats.total||0),done:Number(stats.done||0),late:Number(stats.late||0)}};
}
function taskRow(r:any,withDetail=false){
 const assignee=r.assignee_id?db.prepare(`SELECT ${TEAM_COLS} FROM admin_users WHERE id=?`).get(r.assignee_id) as TeamRow|undefined:undefined;
 let labels:string[]=[];try{const l=JSON.parse(r.labels||'[]');if(Array.isArray(l))labels=l.filter((x:unknown)=>typeof x==='string').slice(0,10)}catch{}
 const base={id:r.id,projectId:r.project_id||null,title:r.title,description:r.description||'',category:CATEGORIES[r.category]?r.category:'autre',status:TASK_STATUSES[r.status]?r.status:'todo',priority:PRIORITIES[r.priority]?r.priority:'normal',assigneeId:r.assignee_id||null,assignee:assignee?{id:assignee.id,displayName:displayName(assignee)}:null,dueDate:r.due_date||null,position:r.position||0,labels,driveUrl:r.drive_url||null,createdBy:r.created_by||null,completedAt:r.completed_at||null,createdAt:r.created_at,updatedAt:r.updated_at,overdue:r.status!=='done'&&!!r.due_date&&r.due_date<today()};
 if(!withDetail)return base;
 const comments=(db.prepare('SELECT c.id,c.user_id,u.email,u.display_name,c.body,c.created_at FROM task_comments c LEFT JOIN admin_users u ON u.id=c.user_id WHERE c.task_id=? ORDER BY c.created_at ASC,c.id ASC').all(r.id) as any[]).map(c=>({id:c.id,userId:c.user_id,author:displayName({email:c.email,display_name:c.display_name}),body:c.body,createdAt:c.created_at}));
 const checklist=(db.prepare('SELECT id,title,done,position FROM task_checklist WHERE task_id=? ORDER BY position ASC,id ASC').all(r.id) as any[]).map(c=>({id:c.id,title:c.title,done:!!c.done,position:c.position}));
 return {...base,comments,checklist};
}

function projectClean(b:any,partial:boolean){
 const out:Record<string,unknown>={};
 if(!partial||'name' in b){const n=S(b.name,140);if(!n)return {error:'name'};out.name=n}
 if(!partial||'client' in b)out.client=cleanOptional(b.client,100);
 if(!partial||'category' in b){const c=S(b.category,30)||'autre';if(!CATEGORIES[c])return {error:'category'};out.category=c}
 if(!partial||'description' in b)out.description=cleanOptional(b.description,4000);
 if(!partial||'status' in b){const s=S(b.status,20)||'active';if(!PROJECT_STATUSES[s]||s==='archived')return {error:'status'};out.status=s}
 if(!partial||'ownerId' in b){const o=intOrNull(b.ownerId);if(!validUser(o))return {error:'owner'};out.owner_id=o}
 if(!partial||'dueDate' in b){const d=S(b.dueDate,10);if(!dateOk(d))return {error:'due_date'};out.due_date=d||null}
 if(!partial||'driveUrl' in b){const u=S(b.driveUrl,500);if(!urlOk(u))return {error:'drive_url'};out.drive_url=u||null}
 return out;
}

export function registerTeam(app:any){
 /* ---------- Annuaire ---------- */
 app.get('/api/admin/team',async()=>{
  const rows=db.prepare(`SELECT ${TEAM_COLS} FROM admin_users ORDER BY CASE COALESCE(pole,'zzz') WHEN 'direction' THEN 0 WHEN 'redaction' THEN 1 WHEN 'production' THEN 2 WHEN 'design' THEN 3 WHEN 'communication' THEN 4 ELSE 5 END, display_name COLLATE NOCASE, email`).all() as TeamRow[];
  return rows.map(teamDto);
 });
 /* Mon profil : chaque membre modifie son pôle, sa fonction et son compte Discord (jamais son rôle). */
 app.patch('/api/admin/team/me',async(req:any,reply:any)=>{
  const u=userOf(req)!,b=(req.body??{}) as any,up=profileUpdates(b);
  if(up&&'error' in up)return reply.code(400).send({error:up.error});
  if(up&&up.sets.length){db.prepare(`UPDATE admin_users SET ${up.sets.join(',')} WHERE id=?`).run(...up.vals,u.id);logActivity(u,'profile.updated','admin_user',u.id,u.email,{self:true})}
  return teamUser(u.id);
 });
 /* Direction : fiche d'un membre (pôle, fonction, compte Discord). */
 app.patch('/api/admin/team/:id',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const id=Number((req.params as any).id),target=db.prepare(`SELECT ${TEAM_COLS} FROM admin_users WHERE id=?`).get(id) as TeamRow|undefined;
  if(!target)return reply.code(404).send({error:'notfound'});
  const b=(req.body??{}) as any,up=profileUpdates(b);
  if(up&&'error' in up)return reply.code(400).send({error:up.error});
  if(up&&up.sets.length){db.prepare(`UPDATE admin_users SET ${up.sets.join(',')} WHERE id=?`).run(...up.vals,id);logActivity(userOf(req),'profile.updated','admin_user',id,target.email,null)}
  return teamUser(id);
 });

 /* ---------- Projets & productions ---------- */
 app.get('/api/admin/projects',async(req:any)=>{
  const q=(req.query??{}) as any,where:string[]=[],vals:unknown[]=[];
  const st=S(q.status,20);if(st){if(!PROJECT_STATUSES[st])return [];where.push('status=?');vals.push(st)}else if(q.includeArchived!=='1'){where.push("status<>'archived'")}
  const cat=S(q.category,30);if(cat){if(!CATEGORIES[cat])return [];where.push('category=?');vals.push(cat)}
  const rows=db.prepare(`SELECT * FROM projects ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END, COALESCE(due_date,'9999-12-31'), updated_at DESC`).all(...vals) as any[];
  return rows.map(projectRow);
 });
 app.get('/api/admin/projects/:id',async(req:any,reply:any)=>{
  const r=db.prepare('SELECT * FROM projects WHERE id=?').get((req.params as any).id) as any;if(!r)return reply.code(404).send({error:'notfound'});
  const tasks=db.prepare("SELECT * FROM tasks WHERE project_id=? ORDER BY CASE status WHEN 'doing' THEN 0 WHEN 'todo' THEN 1 WHEN 'review' THEN 2 ELSE 3 END, position ASC, id ASC").all(r.id) as any[];
  return {...projectRow(r),tasks:tasks.map(t=>taskRow(t))};
 });
 app.post('/api/admin/projects',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const c=projectClean(req.body??{},false);if('error' in c)return reply.code(400).send({error:c.error});
  const name=c.name as string,base=slugify(name)||'projet';let slug=base,n=1;while(db.prepare('SELECT 1 FROM projects WHERE slug=?').get(slug))slug=base+'-'+(++n);
  const now=nowIso(),r=db.prepare('INSERT INTO projects(name,slug,client,category,description,status,owner_id,due_date,drive_url,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(name,slug,c.client??null,c.category??'autre',c.description??null,c.status??'active',c.owner_id??null,c.due_date??null,c.drive_url??null,userOf(req)!.id,now,now);
  const id=Number(r.lastInsertRowid);logActivity(userOf(req),'project.created','project',id,name,{category:c.category});
  return projectRow(db.prepare('SELECT * FROM projects WHERE id=?').get(id));
 });
 app.patch('/api/admin/projects/:id',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const id=Number((req.params as any).id),old=db.prepare('SELECT * FROM projects WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  const c=projectClean(req.body??{},true);if('error' in c)return reply.code(400).send({error:c.error});
  const keys=Object.keys(c);if(keys.length){db.prepare(`UPDATE projects SET ${keys.map(k=>k+'=?').join(',')},updated_at=? WHERE id=?`).run(...keys.map(k=>c[k]),nowIso(),id);logActivity(userOf(req),'project.updated','project',id,c.name??old.name,null)}
  return projectRow(db.prepare('SELECT * FROM projects WHERE id=?').get(id));
 });
 /* Archiver / restaurer : reserve a la Direction. Un projet archive reste consultable et restaurable. */
 app.post('/api/admin/projects/:id/archive',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const id=Number((req.params as any).id),old=db.prepare('SELECT * FROM projects WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  if(old.status==='archived')return projectRow(old);
  const now=nowIso();db.prepare("UPDATE projects SET status='archived',archived_at=?,updated_at=? WHERE id=?").run(now,now,id);logActivity(userOf(req),'project.archived','project',id,old.name,null);
  return projectRow(db.prepare('SELECT * FROM projects WHERE id=?').get(id));
 });
 app.post('/api/admin/projects/:id/restore',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const id=Number((req.params as any).id),old=db.prepare('SELECT * FROM projects WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  if(old.status!=='archived')return projectRow(old);
  db.prepare("UPDATE projects SET status='active',archived_at=NULL,updated_at=? WHERE id=?").run(nowIso(),id);logActivity(userOf(req),'project.restored','project',id,old.name,null);
  return projectRow(db.prepare('SELECT * FROM projects WHERE id=?').get(id));
 });
 app.delete('/api/admin/projects/:id',async(req:any,reply:any)=>{
  if(!requireAdmin(req,reply))return;
  const id=Number((req.params as any).id),old=db.prepare('SELECT * FROM projects WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  db.prepare('DELETE FROM projects WHERE id=?').run(id);logActivity(userOf(req),'project.deleted','project',id,old.name,null);return {ok:true};
 });

 /* ---------- Tâches ---------- */
 app.get('/api/admin/tasks',async(req:any,reply:any)=>{
  const q=(req.query??{}) as any,where:string[]=[],vals:unknown[]=[];
  if(q.projectId!==undefined&&q.projectId!==''){const p=intOrNull(q.projectId);if(!p)return [];where.push('t.project_id=?');vals.push(p)}
  const st=S(q.status,20);if(st){if(!TASK_STATUSES[st])return [];where.push('t.status=?');vals.push(st)}
  const pr=S(q.priority,20);if(pr){if(!PRIORITIES[pr])return [];where.push('t.priority=?');vals.push(pr)}
  const cat=S(q.category,30);if(cat){if(!CATEGORIES[cat])return [];where.push('t.category=?');vals.push(cat)}
  if(q.assigneeId==='me'){where.push('t.assignee_id=?');vals.push(req.uid)}
  else if(q.assigneeId==='none'){where.push('t.assignee_id IS NULL')}
  else if(q.assigneeId!==undefined&&q.assigneeId!==''){const a=intOrNull(q.assigneeId);if(!a)return [];where.push('t.assignee_id=?');vals.push(a)}
  if(q.due==='overdue'){where.push("t.status<>'done' AND t.due_date IS NOT NULL AND t.due_date<?");vals.push(today())}
  else if(q.due==='today'){where.push("t.status<>'done' AND t.due_date=?");vals.push(today())}
  else if(q.due==='week'){const d=new Date(today()+'T00:00:00Z'),end=new Date(d.getTime()+7*86400e3).toISOString().slice(0,10);where.push("t.status<>'done' AND t.due_date>=? AND t.due_date<=?");vals.push(today(),end)}
  if(q.projectId===undefined||q.projectId==='')where.push('(p.id IS NULL OR p.status<>\'archived\')');
  const sql=`SELECT t.*,p.name project_name FROM tasks t LEFT JOIN projects p ON p.id=t.project_id ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY CASE t.status WHEN 'doing' THEN 0 WHEN 'todo' THEN 1 WHEN 'review' THEN 2 ELSE 3 END, t.position ASC, t.id DESC`;
  const rows=db.prepare(sql).all(...vals) as any[];
  const qtext=S(q.q,80).toLowerCase();
  const filtered=qtext?rows.filter(r=>(r.title+' '+(r.description||'')+' '+(r.project_name||'')).toLowerCase().includes(qtext)):rows;
  return filtered.map(r=>({...taskRow(r),projectName:r.project_name||null}));
 });
 app.get('/api/admin/tasks/:id',async(req:any,reply:any)=>{
  const r=db.prepare('SELECT * FROM tasks WHERE id=?').get((req.params as any).id) as any;if(!r)return reply.code(404).send({error:'notfound'});
  const p=r.project_id?db.prepare('SELECT id,name,status FROM projects WHERE id=?').get(r.project_id) as any:null;
  return {...taskRow(r,true),project:p?{id:p.id,name:p.name,status:p.status}:null};
 });
 function taskClean(b:any,old:any=null){
  const editing=!!old,out:Record<string,unknown>={};
  if('title' in b||!editing){const title=S(b.title,200);if(!title)return {error:'title'};out.title=title}
  if('description' in b)out.description=cleanOptional(b.description,4000);
  if('category' in b){const c=S(b.category,30)||'autre';if(!CATEGORIES[c])return {error:'category'};out.category=c}
  if('status' in b){const s=S(b.status,20);if(!TASK_STATUSES[s])return {error:'status'};out.status=s}
  if('priority' in b){const p=S(b.priority,20)||'normal';if(!PRIORITIES[p])return {error:'priority'};out.priority=p}
  if('assigneeId' in b){const a=intOrNull(b.assigneeId);if(!validUser(a))return {error:'assignee'};out.assignee_id=a}
  if('dueDate' in b){const d=S(b.dueDate,10);if(!dateOk(d))return {error:'due_date'};out.due_date=d||null}
  if('driveUrl' in b){const u=S(b.driveUrl,500);if(!urlOk(u))return {error:'drive_url'};out.drive_url=u||null}
  if('labels' in b){
   const raw=Array.isArray(b.labels)?b.labels:typeof b.labels==='string'?b.labels.split(','):null;
   if(!raw)return {error:'labels'};
   out.labels=JSON.stringify(raw.map((x:unknown)=>S(x,24)).filter(Boolean).slice(0,10));
  }
  if('projectId' in b){
   const pid=intOrNull(b.projectId);
   if(pid){const p=db.prepare('SELECT status FROM projects WHERE id=?').get(pid) as any;if(!p)return {error:'project'};const same=!!old&&old.project_id===pid;if(p.status==='archived'&&!same)return {error:'project_archived'}}
   out.project_id=pid;
  }
  /* Une tâche rattachée à un projet archivé ne peut pas en être détachée tant que le projet n'est pas restauré. */
  if(old&&'project_id' in out&&out.project_id!==old.project_id&&old.project_id){
   const cur=db.prepare('SELECT status FROM projects WHERE id=?').get(old.project_id) as any;
   if(cur&&cur.status==='archived')return {error:'project_archived'};
  }
  return out;
 }
 function nextPos(status:string,projectId:number|null){
  const r=db.prepare('SELECT COALESCE(MAX(position),-1)+1 n FROM tasks WHERE status=? AND ((project_id IS NULL AND ? IS NULL) OR project_id=?)').get(status,projectId,projectId) as any;return Number(r?.n||0);
 }
 app.post('/api/admin/tasks',async(req:any,reply:any)=>{
  const u=userOf(req)!,b=(req.body??{}) as any,c=taskClean({category:'autre',priority:'normal',status:'todo',...b},null);
  if('error' in c)return reply.code(400).send({error:c.error});
  const status=(c.status as string)||'todo',projectId=(c.project_id as number|null)??null,now=nowIso();
  const r=db.prepare('INSERT INTO tasks(project_id,title,description,category,status,priority,assignee_id,due_date,position,labels,drive_url,created_by,completed_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(projectId,c.title,c.description??null,c.category??'autre',status,c.priority??'normal',c.assignee_id??null,c.due_date??null,nextPos(status,projectId),c.labels??'[]',c.drive_url??null,u.id,status==='done'?now:null,now,now);
  const id=Number(r.lastInsertRowid);logActivity(u,'task.created','task',id,c.title as string,{projectId});
  if(status==='done'){logActivity(u,'task.completed','task',id,c.title as string,{from:null,to:'done'});addContribution(u.id,'task_done','task',id,{at:now,label:c.title as string})}
  return taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id),true);
 });
 app.patch('/api/admin/tasks/:id',async(req:any,reply:any)=>{
  const u=userOf(req)!,id=Number((req.params as any).id),old=db.prepare('SELECT * FROM tasks WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  const c=taskClean(req.body??{},old);if('error' in c)return reply.code(400).send({error:c.error});
  const keys=Object.keys(c),now=nowIso();if(!keys.length)return taskRow(old,true);
  /* Passage en Terminé / retour en cours : completed_at suit le statut. */
  if('status' in c&&c.status!==old.status){if(c.status==='done'){c.completed_at=now;c.position=nextPos('done',('project_id' in c?(c.project_id as number|null):old.project_id))}else c.completed_at=null}
  db.prepare(`UPDATE tasks SET ${[...keys,'updated_at'].map(k=>k+'=?').join(',')} WHERE id=?`).run(...keys.map(k=>c[k]),now,id);
  logActivity(u,('status' in c&&c.status!==old.status)?'task.status':'task.updated','task',id,c.title??old.title,{status:c.status??old.status});
  if('status' in c&&c.status!==old.status&&c.status==='done')addContribution(u.id,'task_done','task',id,{at:now,label:String(c.title??old.title)});
  return taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id),true);
 });
 /* Changement de statut dédié (Kanban) : accepte une position optionnelle pour le tri dans la colonne. */
 app.post('/api/admin/tasks/:id/status',async(req:any,reply:any)=>{
  const u=userOf(req)!,id=Number((req.params as any).id),old=db.prepare('SELECT * FROM tasks WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  const b=(req.body??{}) as any,status=S(b.status,20);if(!TASK_STATUSES[status])return reply.code(400).send({error:'status'});
  const pos=intOrNull(b.position),now=nowIso();
  if(status===old.status)return taskRow(old,true);
  db.prepare('UPDATE tasks SET status=?,position=?,completed_at=?,updated_at=? WHERE id=?').run(status,pos??nextPos(status,old.project_id||null),status==='done'?now:null,now,id);
  logActivity(u,status==='done'?'task.completed':'task.status','task',id,old.title,{from:old.status,to:status});
  if(status==='done')addContribution(u.id,'task_done','task',id,{at:now,label:old.title});
  return taskRow(db.prepare('SELECT * FROM tasks WHERE id=?').get(id),true);
 });
 /* Réordonnancement dans une colonne (glisser-déposer ou flèches) : {status, ids:[...]} avec contrôle des rôles. */
 app.post('/api/admin/tasks/reorder',async(req:any,reply:any)=>{
  const u=userOf(req)!,b=(req.body??{}) as any,status=S(b.status,20),ids=Array.isArray(b.ids)?b.ids.map((x:unknown)=>Number(x)).filter((n:number)=>Number.isInteger(n)&&n>0).slice(0,500):null;
  if(!TASK_STATUSES[status]||!ids)return reply.code(400).send({error:'invalid'});
  const oldMap=new Map<number,{id:number;status:string;title:string}>();
  if(ids.length){const marks=ids.map(()=>'?').join(',');for(const r of db.prepare(`SELECT id,status,title FROM tasks WHERE id IN (${marks})`).all(...ids) as any[])oldMap.set(Number(r.id),r)}
  const run=db.transaction(()=>{const now=nowIso(),stmt=db.prepare('UPDATE tasks SET status=?,position=?,completed_at=CASE WHEN status=? THEN completed_at WHEN ?=\'done\' THEN COALESCE(completed_at,?) ELSE NULL END,updated_at=? WHERE id=?');
   ids.forEach((id:number,i:number)=>stmt.run(status,i,status,status,now,now,id))});
  run();
  /* Glisser-déposer vers « Terminé » : même crédit présence qu'un changement de statut classique. */
  if(status==='done'){const now=nowIso();for(const id of ids){const o=oldMap.get(Number(id));if(o&&o.status!=='done'){logActivity(u,'task.completed','task',id,o.title,{from:o.status,to:'done'});addContribution(u.id,'task_done','task',id,{at:now,label:o.title})}}}
  return {ok:true};
 });
 app.delete('/api/admin/tasks/:id',async(req:any,reply:any)=>{
  const u=userOf(req)!,id=Number((req.params as any).id),old=db.prepare('SELECT * FROM tasks WHERE id=?').get(id) as any;if(!old)return reply.code(404).send({error:'notfound'});
  if(u.role!=='admin'&&old.created_by!==u.id)return reply.code(403).send({error:'forbidden'});
  db.prepare('DELETE FROM tasks WHERE id=?').run(id);logActivity(u,'task.deleted','task',id,old.title,null);return {ok:true};
 });
 /* Commentaires de travail (toute l'équipe) */
 app.post('/api/admin/tasks/:id/comments',async(req:any,reply:any)=>{
  const u=userOf(req)!,id=Number((req.params as any).id),t=db.prepare('SELECT id,title FROM tasks WHERE id=?').get(id) as any;if(!t)return reply.code(404).send({error:'notfound'});
  const body=S((req.body??{})?.body,2000);if(!body)return reply.code(400).send({error:'body'});
  const now=nowIso(),r=db.prepare('INSERT INTO task_comments(task_id,user_id,body,created_at) VALUES(?,?,?,?)').run(id,u.id,body,now);
  db.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(now,id);logActivity(u,'task.comment','task',id,t.title,null);
  addContribution(u.id,'task_commented','task',id,{at:now,label:t.title});
  return {id:Number(r.lastInsertRowid),userId:u.id,author:displayName(u),body,createdAt:now};
 });
 app.delete('/api/admin/tasks/:id/comments/:cid',async(req:any,reply:any)=>{
  const u=userOf(req)!,id=Number((req.params as any).id),cid=Number((req.params as any).cid),c=db.prepare('SELECT * FROM task_comments WHERE id=? AND task_id=?').get(cid,id) as any;if(!c)return reply.code(404).send({error:'notfound'});
  if(u.role!=='admin'&&c.user_id!==u.id)return reply.code(403).send({error:'forbidden'});
  db.prepare('DELETE FROM task_comments WHERE id=?').run(cid);return {ok:true};
 });
 /* Checklist */
 app.post('/api/admin/tasks/:id/checklist',async(req:any,reply:any)=>{
  const id=Number((req.params as any).id),t=db.prepare('SELECT id FROM tasks WHERE id=?').get(id) as any;if(!t)return reply.code(404).send({error:'notfound'});
  const title=S((req.body??{})?.title,200);if(!title)return reply.code(400).send({error:'title'});
  const pos=Number((db.prepare('SELECT COALESCE(MAX(position),-1)+1 n FROM task_checklist WHERE task_id=?').get(id) as any)?.n||0),now=nowIso();
  const r=db.prepare('INSERT INTO task_checklist(task_id,title,done,position,created_at) VALUES(?,?,0,?,?)').run(id,title,pos,now);
  db.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(now,id);
  return {id:Number(r.lastInsertRowid),title,done:false,position:pos};
 });
 app.patch('/api/admin/tasks/:id/checklist/:cid',async(req:any,reply:any)=>{
  const id=Number((req.params as any).id),cid=Number((req.params as any).cid),c=db.prepare('SELECT * FROM task_checklist WHERE id=? AND task_id=?').get(cid,id) as any;if(!c)return reply.code(404).send({error:'notfound'});
  const b=(req.body??{}) as any,title='title' in b?S(b.title,200):c.title;if(!title)return reply.code(400).send({error:'title'});
  const done='done' in b?(b.done?1:0):c.done,now=nowIso();
  db.prepare('UPDATE task_checklist SET title=?,done=? WHERE id=?').run(title,done,cid);db.prepare('UPDATE tasks SET updated_at=? WHERE id=?').run(now,id);
  return {id:cid,title,done:!!done,position:c.position};
 });
 app.delete('/api/admin/tasks/:id/checklist/:cid',async(req:any,reply:any)=>{
  const id=Number((req.params as any).id),cid=Number((req.params as any).cid),c=db.prepare('SELECT 1 FROM task_checklist WHERE id=? AND task_id=?').get(cid,id);if(!c)return reply.code(404).send({error:'notfound'});
  db.prepare('DELETE FROM task_checklist WHERE id=?').run(cid);return {ok:true};
 });
}

/* Petit slug URL compatible avec le reste du site (sans accents ni espaces). */
function slugify(s:string){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70)}
