/* ICT.RTV — rôles, droits et journal (lot 4).
   - admin : administrateur principal (tout) ; intern : stagiaire (brouillons propres, envoi et métadonnées de ses
     propres fichiers, demande de publication ; ni publication, ni suppression d'un publié, ni réglages/pages/tarifs/
     partenaires/comptes, ni devis/messages).
   - Chaque route de l'administration vérifie le rôle et la propriété côté serveur via ces helpers.
   - item_history : cycle de vie d'un contenu ; activity_log : journal global avec e-mail snapshoté. */
import {db} from './db';

export type Role='admin'|'intern';
export type User={id:number;email:string;role:Role;display_name:string|null};
export const userById=(id:number|null|undefined):User|null=>{
 if(!id)return null;
 const r=db.prepare('SELECT id,email,role,display_name FROM admin_users WHERE id=?').get(id) as User|undefined;
 return r?{...r,role:r.role==='intern'?'intern':'admin'}:null;
};
export const userOf=(req:any):User|null=>userById(req?.uid);
export const displayName=(u:{email?:string|null;display_name?:string|null}|null|undefined)=>String(u?.display_name||'').trim()||String(u?.email||'').split('@')[0]||'—';
export const isAdmin=(req:any):boolean=>userOf(req)?.role==='admin';
export function requireAdmin(req:any,reply:any):boolean{
 if(isAdmin(req))return true;
 reply.code(403).send({error:'forbidden'});return false;
}
export type ItemAccess={id:number;created_by:number|null;status:string;live_at:string|null;type?:string;slug?:string};
/* Intern: sees published items (read-only live version) and owns the rest (drafts, pending, changes, revisions). */
export const canViewItem=(u:User,row:ItemAccess)=>u.role==='admin'||!!row.live_at||row.created_by===u.id;
/* Intern: edits only own items in draft/changes, or own published item (creates a revision draft; live_* untouched). */
export const canEditItem=(u:User,row:ItemAccess)=>u.role==='admin'||(row.created_by===u.id&&['draft','changes','published'].includes(row.status));
export const canSubmitItem=(u:User,row:ItemAccess)=>{if(u.role==='admin')return ['draft','changes'].includes(row.status);return row.created_by===u.id&&['draft','changes'].includes(row.status)};
export const canDeleteItem=(u:User,row:ItemAccess)=>u.role==='admin'||(row.created_by===u.id&&!row.live_at);
export const canHistoryItem=(u:User,row:ItemAccess)=>u.role==='admin'||row.created_by===u.id;

export const nowIso=()=>new Date().toISOString();
export function logActivity(user:User|null,action:string,entityType?:string|null,entityId?:number|null,label?:string|null,details?:unknown){
 db.prepare('INSERT INTO activity_log(user_id,user_email,action,entity_type,entity_id,label,details,created_at) VALUES(?,?,?,?,?,?,?,?)')
  .run(user?.id??null,user?.email??null,action,entityType??null,entityId??null,label??null,details===undefined?null:JSON.stringify(details),nowIso());
}
export function logHistory(itemId:number,userId:number|null,action:string,fromStatus:string|null,toStatus:string|null,comment?:string|null){
 db.prepare('INSERT INTO item_history(item_id,user_id,action,from_status,to_status,comment,created_at) VALUES(?,?,?,?,?,?,?)')
  .run(itemId,userId,action,fromStatus,toStatus,comment??null,nowIso());
}
export function itemHistory(itemId:number){
 const rows=db.prepare('SELECT h.*,u.email user_email,u.display_name user_name FROM item_history h LEFT JOIN admin_users u ON u.id=h.user_id WHERE h.item_id=? ORDER BY h.created_at DESC,h.id DESC').all(itemId) as any[];
 return rows.map(r=>({id:r.id,action:r.action,from_status:r.from_status,to_status:r.to_status,comment:r.comment,created_at:r.created_at,user_id:r.user_id,user_email:r.user_email||null,user_name:displayName({email:r.user_email,display_name:r.user_name})}));
}
/* Count admins left if a user is removed or demoted: the last main administrator is protected. */
export const otherAdmins=(exceptId:number)=>Number((db.prepare("SELECT COUNT(*) n FROM admin_users WHERE role='admin' AND id<>?").get(exceptId) as any)?.n||0);
