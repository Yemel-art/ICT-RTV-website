import {useCallback,useEffect,useState} from 'react';import {Pw,KeyBox} from './Pw';
/* « Mon compte »: everything about access to the administration, in the admin's hands. Each change asks for the current password. */
type Role='admin'|'intern';type Adm={id:number;email:string;role?:Role;display_name?:string|null;created_at:string};
type Acc={id:number;email:string;role:Role;displayName?:string;hasKey:boolean;sessions:number;admins?:Adm[]};
const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
const call=async(u:string,m:string,b?:object)=>{const r=await fetch(u,{method:m,headers:b?H:{'X-Requested-With':'ict-admin'},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||String(r.status));return j};
const MSG:Record<string,string>={current:'Mot de passe actuel incorrect.',password:'Le mot de passe doit faire au moins 10 caractères.',email:'Adresse e-mail invalide.',taken:'Cette adresse est déjà utilisée par un compte.',self:'Vous ne pouvez pas supprimer votre propre compte.',last_admin:'Le dernier administrateur principal ne peut être ni supprimé ni rétrogradé.',forbidden:'Action réservée à l’administrateur principal.','429':'Trop de tentatives. Réessayez dans une minute.'};
const why=(x:unknown)=>MSG[(x as Error).message]||'Action impossible. Réessayez.';
function Card({title,children}:{title:string;children:React.ReactNode}){return <section className="acc-card"><h3>{title}</h3>{children}</section>}
export default function Account({onOut,onKey,onTeam}:{onOut:()=>void;onKey:()=>void;onTeam?:()=>void}){const [a,setA]=useState<Acc|null>(null),[err,setErr]=useState('');
const load=useCallback(()=>call('/api/admin/account','GET').then(setA).catch(x=>(x as Error).message==='unauthorized'?onOut():setErr('Chargement impossible.')),[onOut]);
useEffect(()=>{load()},[load]);
if(!a)return <p className="note">{err||'Chargement…'}</p>;
return(<div className="acc"><h2>Mon compte</h2><p className="note">Connecté en tant que <strong>{a.email}</strong> ({a.role==='admin'?'administrateur principal':'stagiaire'}). Chaque changement demande votre mot de passe actuel. Aucun service extérieur (Google, e-mail) n’est utilisé.</p>
{onTeam&&<Card title="Profil dans l’équipe"><p className="note">Pôle, fonction, pseudo et identifiant Discord se règlent dans la page Équipe. Votre adresse e-mail, votre mot de passe et votre rôle restent ici.</p><button type="button" className="btn line" onClick={onTeam}>Ouvrir mon profil d’équipe</button></Card>}<PwChange onDone={load}/><KeyCard a={a} onDone={()=>{onKey();load()}}/><EmailChange a={a} onDone={load}/>{a.role==='admin'&&a.admins&&<Admins a={a} admins={a.admins} onDone={load}/>}
<Card title="Appareils connectés"><p>{a.sessions>1?`Votre compte est ouvert sur ${a.sessions} navigateurs ou appareils (celui-ci compris).`:'Votre compte n’est ouvert que sur ce navigateur.'} Une session dure 8 heures.</p>
<Others n={a.sessions} onDone={load}/></Card></div>)}
function PwChange({onDone}:{onDone:()=>void}){const [c,setC]=useState(''),[p,setP]=useState(''),[p2,setP2]=useState(''),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
return(<Card title="Changer le mot de passe"><form className="form" onSubmit={async e=>{e.preventDefault();setErr('');setMsg('');if(p!==p2)return setErr('Les deux nouveaux mots de passe ne sont pas identiques.');setBusy(true);
try{await call('/api/admin/account/password','PUT',{current:c,password:p});setC('');setP('');setP2('');setMsg('Mot de passe changé. Les autres appareils ont été déconnectés.');onDone()}catch(x){setErr(why(x))}setBusy(false)}}>
<Pw id="a-cur" label="Mot de passe actuel" value={c} onChange={setC}/>
<Pw id="a-new" label="Nouveau mot de passe" auto="new-password" min={10} value={p} onChange={setP} hint="Au moins 10 caractères."/>
<Pw id="a-new2" label="Confirmer le nouveau mot de passe" auto="new-password" min={10} value={p2} onChange={setP2}/>
{err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="okmsg" role="status">{msg}</p>}<button className="block btn" disabled={busy}>Changer le mot de passe</button></form></Card>)}
function KeyCard({a,onDone}:{a:Acc;onDone:()=>void}){const [c,setC]=useState(''),[k,setK]=useState(''),[err,setErr]=useState(''),[open,setOpen]=useState(false);
return(<Card title="Clé de secours (mot de passe oublié)">
<p><span className={'tag '+(a.hasKey?'completed':'pending')}>{a.hasKey?'Active':'Aucune'}</span></p>
<p className="note">La clé de secours sert sur la page « Mot de passe oublié ? ». Elle remplace l’e-mail de réinitialisation : rien n’est envoyé nulle part. Créer une nouvelle clé annule l’ancienne.</p>
{k?<KeyBox k={k} email={a.email} done="C’est noté" onDone={()=>{setK('');setOpen(false);onDone()}}/>:open?
<form className="form" onSubmit={async e=>{e.preventDefault();setErr('');try{const r=await call('/api/admin/account/key','POST',{current:c});setC('');setK(r.key)}catch(x){setErr(why(x))}}}>
<Pw id="k-cur" label="Mot de passe actuel" value={c} onChange={setC}/>{err&&<p className="err" role="alert">{err}</p>}
<div className="acts"><button className="btn">{a.hasKey?'Créer une nouvelle clé':'Créer ma clé'}</button><button type="button" className="btn line" onClick={()=>setOpen(false)}>Annuler</button></div></form>
:<button className="btn" onClick={()=>setOpen(true)}>{a.hasKey?'Remplacer la clé':'Créer ma clé de secours'}</button>}</Card>)}
function EmailChange({a,onDone}:{a:Acc;onDone:()=>void}){const [e,setE]=useState(a.email),[c,setC]=useState(''),[msg,setMsg]=useState(''),[err,setErr]=useState('');
return(<Card title="Adresse e-mail de connexion"><form className="form" onSubmit={async ev=>{ev.preventDefault();setErr('');setMsg('');
try{await call('/api/admin/account/email','PUT',{current:c,email:e});setC('');setMsg('Adresse changée. Utilisez-la à la prochaine connexion.');onDone()}catch(x){setErr(why(x))}}}>
<div className="f"><label htmlFor="a-email">Nouvelle adresse</label><input id="a-email" type="email" required value={e} onChange={x=>setE(x.target.value)}/></div>
<Pw id="e-cur" label="Mot de passe actuel" value={c} onChange={setC}/>
{err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="okmsg" role="status">{msg}</p>}<button className="btn" disabled={e.trim().toLowerCase()===a.email}>Changer l’adresse</button></form></Card>)}
function Admins({a,admins,onDone}:{a:Acc;admins:Adm[];onDone:()=>void}){const [add,setAdd]=useState(false),[e,setE]=useState(''),[p,setP]=useState(''),[c,setC]=useState(''),[role,setRole]=useState<Role>('intern'),[dn,setDn]=useState(''),[err,setErr]=useState(''),[del,setDel]=useState<number|null>(null),[k,setK]=useState<{k:string;e:string}|null>(null);
const setRoleOf=async(x:Adm,r:Role)=>{setErr('');try{await call('/api/admin/admins/'+x.id,'PATCH',{role:r});onDone()}catch(y){setErr(why(y))}};
return(<Card title="Comptes de l’administration"><p className="note">L’<strong>administrateur principal</strong> peut tout faire (publier, réglages, demandes, comptes). Le <strong>stagiaire</strong> rédige ses propres brouillons, envoie des images et demande la publication ; il ne voit ni les réglages, ni les demandes, ni les comptes. Le dernier administrateur principal est protégé.</p>
<ul className="adm-list">{admins.map(x=><li key={x.id}><span>{x.display_name?<><strong>{x.display_name}</strong> · </>:null}{x.email}{x.id===a.id&&<span className="tag">vous</span>} <span className={'tag '+(x.role==='admin'?'completed':'pending')}>{x.role==='admin'?'Administrateur principal':'Stagiaire'}</span></span><span className="note">depuis le {x.created_at?.slice(0,10)||'—'}</span>
<span className="acts"><label className="note">Rôle <select aria-label={'Rôle de '+x.email} value={x.role||'admin'} onChange={ev=>setRoleOf(x,ev.target.value as Role)}><option value="admin">Administrateur principal</option><option value="intern">Stagiaire</option></select></label>
{x.id!==a.id&&(del===x.id?<><button className="btn line" onClick={async()=>{setErr('');try{await call('/api/admin/admins/'+x.id,'DELETE');setDel(null);onDone()}catch(y){setErr(why(y))}}}>Confirmer le retrait</button><button className="btn line" onClick={()=>setDel(null)}>Annuler</button></>:<button className="btn line" onClick={()=>setDel(x.id)}>Retirer l’accès</button>)}</span></li>)}</ul>
{k?<><p>Compte créé pour <strong>{k.e}</strong>. Donnez-lui son mot de passe et cette clé de secours :</p><KeyBox k={k.k} email={k.e} done="C’est transmis" onDone={()=>setK(null)}/></>:
add?<form className="form" onSubmit={async ev=>{ev.preventDefault();setErr('');try{const r=await call('/api/admin/admins','POST',{email:e,password:p,current:c,role,displayName:dn});setK({k:r.key,e});setE('');setP('');setC('');setDn('');setRole('intern');setAdd(false);onDone()}catch(x){setErr(why(x))}}}>
<div className="f"><label htmlFor="n-email">E-mail du nouveau compte</label><input id="n-email" type="email" required value={e} onChange={x=>setE(x.target.value)}/></div>
<div className="f"><label htmlFor="n-name">Nom affiché (facultatif)</label><input id="n-name" value={dn} maxLength={80} onChange={x=>setDn(x.target.value)} placeholder="ex. Prénom Nom"/></div>
<div className="f"><label htmlFor="n-role">Rôle</label><select id="n-role" value={role} onChange={x=>setRole(x.target.value as Role)}><option value="intern">Stagiaire</option><option value="admin">Administrateur principal</option></select></div>
<Pw id="n-pw" label="Son mot de passe (il pourra le changer)" auto="new-password" min={10} value={p} onChange={setP} hint="Au moins 10 caractères."/>
<Pw id="n-cur" label="Votre mot de passe actuel" value={c} onChange={setC}/>
{err&&<p className="err" role="alert">{err}</p>}<div className="acts"><button className="btn">Ajouter</button><button type="button" className="btn line" onClick={()=>setAdd(false)}>Annuler</button></div></form>
:<>{err&&<p className="err" role="alert">{err}</p>}<button className="btn" onClick={()=>setAdd(true)}>+ Ajouter un compte</button></>}</Card>)}
function Others({n,onDone}:{n:number;onDone:()=>void}){const [msg,setMsg]=useState('');
return <>{n>1&&<button className="btn line" onClick={async()=>{await call('/api/admin/account/logout-others','POST');setMsg('Les autres appareils ont été déconnectés.');onDone()}}>Déconnecter les autres appareils</button>}{msg&&<p className="okmsg" role="status">{msg}</p>}</>}
