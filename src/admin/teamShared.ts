/* Espace équipe (v1.5) : types et libellés partagés entre Projets, Tâches et Équipe. */
export type Role='admin'|'intern';
export type Pole='direction'|'redaction'|'production'|'design'|'communication';
export type Category='redaction'|'video'|'design'|'communication'|'autre';
export type TaskStatus='todo'|'doing'|'review'|'done';
export type Priority='low'|'normal'|'high'|'urgent';
export type ProjectStatus='active'|'paused'|'archived';

export const POLES:Record<Pole,string>={direction:'Direction',redaction:'Rédaction',production:'Production',design:'Design',communication:'Communication'};
export const CATEGORIES:Record<Category,string>={redaction:'Rédaction',video:'Vidéo',design:'Design',communication:'Communication',autre:'Autre'};
export const TASK_STATUSES:Record<TaskStatus,string>={todo:'À faire',doing:'En cours',review:'À relire',done:'Terminé'};
export const PRIORITIES:Record<Priority,string>={low:'Basse',normal:'Normale',high:'Haute',urgent:'Urgente'};
export const PROJECT_STATUSES:Record<ProjectStatus,string>={active:'Actif',paused:'En pause',archived:'Archivé'};
export const TASK_ORDER:TaskStatus[]=['todo','doing','review','done'];

export type Member={id:number;email:string;role:Role;displayName:string;pole:Pole|null;jobTitle:string|null;discordUserId:string|null;discordUsername:string|null;createdAt:string};
export type Project={id:number;name:string;slug:string;client:string;category:Category;description:string;status:ProjectStatus;ownerId:number|null;owner:Member|null;dueDate:string|null;driveUrl:string|null;discordThreadId:string|null;createdBy:number|null;archivedAt:string|null;createdAt:string;updatedAt:string;stats:{total:number;done:number;late:number}};
export type TaskComment={id:number;userId:number|null;author:string;body:string;createdAt:string};
export type ChecklistItem={id:number;title:string;done:boolean;position:number};
export type Task={id:number;projectId:number|null;projectName?:string|null;title:string;description:string;category:Category;status:TaskStatus;priority:Priority;assigneeId:number|null;assignee:{id:number;displayName:string}|null;dueDate:string|null;position:number;labels:string[];driveUrl:string|null;createdBy:number|null;completedAt:string|null;createdAt:string;updatedAt:string;overdue:boolean};
export type TaskDetail=Task&{comments:TaskComment[];checklist:ChecklistItem[];project?:{id:number;name:string;status:ProjectStatus}|null};

export const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
export async function call<T=any>(u:string,m='GET',b?:object):Promise<T>{
 const r=await fetch(u,{method:m,headers:b?H:{'X-Requested-With':'ict-admin'},body:b?JSON.stringify(b):undefined});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.error||String(r.status));
 return j as T;
}
export const errMsg=(x:unknown)=>{
 const m=(x as Error)?.message||'';
 const M:Record<string,string>={forbidden:'Action réservée à la direction.',notfound:'Élément introuvable.',name:'Le nom du projet est obligatoire.',title:'Le titre est obligatoire.',category:'Catégorie invalide.',status:'Statut invalide.',priority:'Priorité invalide.',assignee:'Membre assigné introuvable.',due_date:'Date d’échéance invalide.',drive_url:'Le lien doit commencer par http:// ou https://',labels:'Étiquettes invalides.',project:'Projet introuvable.',project_archived:'Ce projet est archivé : restaurez-le pour y ajouter des tâches.',body:'Le commentaire est vide.',pole:'Pôle invalide.',discord:'L’identifiant Discord doit être un nombre (mode développeur).',owner:'Référent introuvable.',range:'Période invalide.',user:'Membre introuvable.',type:'Type d’activité invalide.',label:'Le libellé doit contenir au moins 2 caractères.',day:'Date invalide : choisissez aujourd’hui ou un jour des 7 derniers jours.',future:'La date ne peut pas être dans le futur.',too_old:'La date est trop ancienne : 7 jours en arrière au maximum.',note:'Note trop longue.',activity:'Activité déclarée introuvable.'};
 return M[m]||'Action impossible. Réessayez.';
};
/* AAAA-MM-JJ local (Douala) pour les champs date et les comparaisons d'échéance. */
export const dayStr=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
export const frDate=(s:string|null|undefined)=>{if(!s)return '';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?`${m[3]}/${m[2]}/${m[1]}`:s};
export const frDateTime=(s:string|null|undefined)=>{if(!s)return '';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
export const initial=(n:string)=>n.trim().slice(0,1).toUpperCase()||'?';
