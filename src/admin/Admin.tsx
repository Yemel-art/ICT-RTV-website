import {useCallback,useEffect,useState} from 'react';import {CFG,Items} from './Items';import Settings from './Settings';import Prices from './Prices';import Creatives from './Creatives';import Slots from './Slots';import Partners from './Partners';import Overview from './Overview';import Account from './Account';import Policy from './Policy';import {Pw,KeyBox} from './Pw';
type Status='pending'|'reviewed'|'completed';
type Q={id:number;full_name:string;phone:string;email:string;event_type:string;event_date:string;location:string;services:string[];service?:string;budget?:string;contact_method?:string;message:string;status:Status;created_at:string};
type M={id:number;name:string;email:string;subject:string;message:string;created_at:string;handled_at?:string|null};
type Me={id:number;email:string;displayName:string;role:'admin'|'intern'};
const api=async(u:string,m='GET',b?:object)=>{const r=await fetch(u,{method:m,headers:{...(b?{'Content-Type':'application/json'}:{}),'X-Requested-With':'ict-admin'},body:b?JSON.stringify(b):undefined});
if(!r.ok)throw new Error(String(r.status));return r.json()};
const ST:Record<Status,string>={pending:'En attente',reviewed:'Examinée',completed:'Terminée'};
const WAYS:Record<string,string>={email:'E-mail',phone:'Appel téléphonique',whatsapp:'WhatsApp'};
function Login({onIn}:{onIn:()=>void}){const [err,setErr]=useState(''),[busy,setBusy]=useState(false),[forgot,setForgot]=useState(false),[done,setDone]=useState('');
const submit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();const d=new FormData(e.currentTarget);setBusy(true);setErr('');
try{await api('/api/admin/login','POST',{email:d.get('email'),password:d.get('password')});onIn()}
catch(x){setErr((x as Error).message==='429'?'Trop de tentatives. Réessayez dans une minute.':'E-mail ou mot de passe incorrect.')}setBusy(false)};
if(forgot)return <Recover onBack={(m)=>{setForgot(false);setDone(m||'')}}/>;
return(<main className="page"><h1>Administration</h1><form className="form" onSubmit={submit}>
{done&&<p className="ok" role="status">{done}</p>}
<div className="f"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="username" required/></div>
<Pw id="password" label="Mot de passe"/>
{err&&<p className="err" role="alert">{err}</p>}<button className="block btn" disabled={busy}>{busy?'Connexion…':'Se connecter'}</button>
<button type="button" className="linkbtn" onClick={()=>setForgot(true)}>Mot de passe oublié ?</button></form></main>)}
/* Forgotten password, without e-mail or any outside service: e-mail + recovery key (clé de secours) + new password.
   Deliberately minimal: no key format hint, no single-use hint and no server instructions on this public screen. */
function Recover({onBack}:{onBack:(msg?:string)=>void}){const [err,setErr]=useState(''),[busy,setBusy]=useState(false),[pw,setPw]=useState(''),[pw2,setPw2]=useState(''),[key,setKey]=useState(''),[email,setEmail]=useState('');
const submit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();const d=new FormData(e.currentTarget);setErr('');
if(pw.length<10)return setErr('Le nouveau mot de passe doit contenir au moins 10 caractères.');
if(pw!==pw2)return setErr('Les deux mots de passe ne sont pas identiques.');setBusy(true);
try{const r=await api('/api/admin/recover','POST',{email:d.get('email'),key:d.get('key'),password:pw});setEmail(String(d.get('email')));setKey(r.key)}
catch(x){const m=(x as Error).message;setErr(m==='429'?'Trop de tentatives. Réessayez dans une minute.':'E-mail ou clé de secours incorrect.')}setBusy(false)};
if(key)return(<main className="page"><h1>Mot de passe changé</h1><p className="lead">Votre ancienne clé de secours ne fonctionne plus. Voici la nouvelle :</p>
<KeyBox k={key} email={email} done="Aller à la connexion" onDone={()=>onBack('Mot de passe changé. Connectez-vous avec le nouveau.')}/></main>);
return(<main className="page"><h1>Mot de passe oublié</h1>
<p className="lead">Choisissez un nouveau mot de passe avec votre clé de secours.</p>
<form className="form" onSubmit={submit}>
<div className="f"><label htmlFor="r-email">E-mail</label><input id="r-email" name="email" type="email" autoComplete="username" required/></div>
<div className="f"><label htmlFor="r-key">Clé de secours</label><input id="r-key" name="key" autoComplete="off" spellCheck={false} autoCapitalize="characters" required className="mono"/></div>
<Pw id="r-pw" label="Nouveau mot de passe" auto="new-password" min={10} value={pw} onChange={setPw} hint="Au moins 10 caractères."/>
<Pw id="r-pw2" label="Confirmer le nouveau mot de passe" auto="new-password" min={10} value={pw2} onChange={setPw2}/>
{err&&<p className="err" role="alert">{err}</p>}
<button className="block btn" disabled={busy}>{busy?'Enregistrement…':'Changer le mot de passe'}</button>
<button type="button" className="linkbtn" onClick={()=>onBack()}>← Retour à la connexion</button></form></main>)}
/* Sidebar sections of the admin: Pilotage (overview + requests), Contenus (the 7 content types), Site, Compte.
   An intern (stagiaire) sees only Aperçu, the 7 content types and Mon compte: no Demandes (devis/messages) and no Site
   (Réglages, Pages du site, tarifs, partenaires, photos). The server enforces the same matrix on every route. */
const NAVG_ADMIN:[string,[string,string][]][]=[
 ['Pilotage',[['o','Aperçu'],['q','Demandes de devis'],['m','Messages']]],
 ['Contenus',Object.entries(CFG).map(([k,v])=>[k,v.label] as [string,string])],
 ['Site',[['s','Coordonnées'],['pe','Politique éditoriale'],['cr','Créatifs'],['p','Tarifs'],['pt','Partenaires'],['ph','Photos et vidéos du site']]],
 ['Compte',[['a','Mon compte']]]];
const NAVG_INTERN:[string,[string,string][]][]=[
 ['Pilotage',[['o','Aperçu']]],
 ['Contenus',Object.entries(CFG).map(([k,v])=>[k,v.label] as [string,string])],
 ['Compte',[['a','Mon compte']]]];
function Panel({onOut}:{onIn?:void;onOut:()=>void}){
const [me,setMe]=useState<Me|null>(null),[tab,setTab]=useState<string>('o'),[qs,setQs]=useState<Q[]>([]),[ms,setMs]=useState<M[]>([]),[flt,setFlt]=useState<'all'|Status>('all'),[del,setDel]=useState<number|null>(null),[err,setErr]=useState('');
const [noKey,setNoKey]=useState(false);useEffect(()=>{api('/api/admin/account').then(a=>setNoKey(!a.hasKey)).catch(()=>{})},[]);
useEffect(()=>{api('/api/admin/me').then(setMe).catch(x=>{if((x as Error).message==='401')onOut()})},[onOut]);
const role=me?.role||'intern',isAdminRole=role==='admin',NAVG=isAdminRole?NAVG_ADMIN:NAVG_INTERN;
useEffect(()=>{if(me&&!NAVG.some(([,items])=>items.some(([k])=>k===tab)))setTab('o')},[me,tab,NAVG]);
const load=useCallback(async()=>{if(!me)return;try{if(isAdminRole){setQs(await api('/api/admin/quotes'));setMs(await api('/api/admin/messages'))}else{setQs([]);setMs([])}setErr('')}catch(x){if((x as Error).message==='401')onOut();else setErr('Chargement impossible. Réessayez.')}},[onOut,me,isAdminRole]);
useEffect(()=>{load()},[load]);
const act=async(f:()=>Promise<unknown>)=>{try{await f();setDel(null);await load()}catch{setErr('Action impossible. Réessayez.')}};
const shown=qs.filter(q=>flt==='all'||q.status===flt),pending=qs.filter(q=>q.status==='pending').length,unhandled=ms.filter(m=>!m.handled_at).length;
return(<main className="page adm"><header className="adm-h"><div><p className="label">ICT.RTV{me?` · ${isAdminRole?'Administrateur principal':'Stagiaire'}`:''}</p><h1>Administration</h1></div>
 <div className="adm-user">{me&&<span className="note">{me.displayName} · {me.email}</span>}<button className="btn line" onClick={async()=>{await api('/api/admin/logout','POST');onOut()}}>Se déconnecter</button></div></header>
<div className="adm-body">
<nav className="adm-nav" aria-label="Rubriques de l’administration">
 {NAVG.map(([g,items])=>(<div key={g} className="adm-nav-g"><p className="label">{g}</p>{items.map(([k,l])=>(<button key={k} type="button" aria-current={tab===k?'page':undefined} onClick={()=>{setErr('');setTab(k)}}><span>{l}</span>
  {k==='q'&&<span className={'cnt'+(pending?' is-due':'')} title={pending?pending+' en attente':undefined}>{qs.length}</span>}{k==='m'&&<span className={'cnt'+(unhandled?' is-due':'')} title={unhandled?unhandled+' à traiter':undefined}>{ms.length}</span>}</button>))}</div>))}
</nav>
<div className="adm-main">
{noKey&&tab!=='a'&&<p className="banner" role="status">Vous n’avez pas encore de clé de secours : sans elle, un mot de passe oublié ne peut être changé que sur l’ordinateur du site. <button className="linkbtn" onClick={()=>setTab('a')}>En créer une</button></p>}
{!isAdminRole&&me&&<p className="note">Compte stagiaire : vous pouvez rédiger vos brouillons, envoyer des images et demander leur publication. La publication, les réglages, les demandes et les comptes sont réservés à l’administrateur principal.</p>}
{err&&<p className="err" role="alert">{err}</p>}
{tab==='o'&&<Overview role={role} onTab={t=>{setErr('');setTab(t)}}/>}
{isAdminRole&&tab==='q'&&<><div className="f"><label htmlFor="flt">Filtrer par statut</label><select id="flt" value={flt} onChange={e=>setFlt(e.target.value as 'all'|Status)}><option value="all">Tous</option>{(Object.keys(ST) as Status[]).map(s=><option key={s} value={s}>{ST[s]}</option>)}</select></div>
{!shown.length&&<p className="note">Aucune demande pour le moment.</p>}
{shown.map(q=>(<details key={q.id} className="row"><summary><strong>{q.full_name}</strong> · {q.service||q.event_type} · {q.event_date||q.created_at.slice(0,10)} <span className={'tag '+q.status}>{ST[q.status]}</span></summary>
<dl className="det"><div><dt>Téléphone</dt><dd>{q.phone}</dd></div><div><dt>E-mail</dt><dd>{q.email||'—'}</dd></div>
{q.service&&<div><dt>Service</dt><dd>{q.service}</dd></div>}{q.budget&&<div><dt>Budget</dt><dd>{q.budget}</dd></div>}{q.contact_method&&<div><dt>Contact préféré</dt><dd>{WAYS[q.contact_method]||q.contact_method}</dd></div>}
{q.event_type&&<div><dt>Type d’événement</dt><dd>{q.event_type}</dd></div>}{q.event_date&&<div><dt>Date</dt><dd>{q.event_date}</dd></div>}{q.location&&<div><dt>Lieu</dt><dd>{q.location}</dd></div>}
{!!q.services?.length&&<div><dt>Services</dt><dd>{q.services.join(', ')}</dd></div>}<div><dt>Description</dt><dd>{q.message||'—'}</dd></div><div><dt>Reçue le</dt><dd>{q.created_at}</dd></div></dl>
<div className="acts"><label>Statut <select value={q.status} onChange={e=>act(()=>api('/api/admin/quotes/'+q.id,'PATCH',{status:e.target.value}))}>{(Object.keys(ST) as Status[]).map(s=><option key={s} value={s}>{ST[s]}</option>)}</select></label>
{del===q.id?<><button className="btn line" onClick={()=>act(()=>api('/api/admin/quotes/'+q.id,'DELETE'))}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDel(null)}>Annuler</button></>:<button className="btn line" onClick={()=>setDel(q.id)}>Supprimer</button>}</div></details>))}</>}
{tab in CFG&&<Items type={tab} role={role} uid={me?.id??null}/>}
{isAdminRole&&tab==='m'&&<>{!ms.length&&<p className="note">Aucun message pour le moment.</p>}{ms.map(m=>(<details key={m.id} className="row"><summary><strong>{m.subject}</strong> · {m.name} · {m.created_at} <span className={'tag '+(m.handled_at?'completed':'pending')}>{m.handled_at?'Traité':'À traiter'}</span></summary><p><a href={'mailto:'+m.email}>{m.email}</a></p><p>{m.message}</p>
 <div className="acts"><button className="btn line" onClick={()=>act(()=>api('/api/admin/messages/'+m.id,'PATCH',{handled:!m.handled_at}))}>{m.handled_at?'Rouvrir':'Marquer comme traité'}</button></div></details>))}</>}
{isAdminRole&&tab==='s'&&<Settings/>}{isAdminRole&&tab==='pe'&&<Policy/>}{isAdminRole&&tab==='cr'&&<Creatives/>}{isAdminRole&&tab==='p'&&<Prices/>}{isAdminRole&&tab==='pt'&&<Partners/>}{isAdminRole&&tab==='ph'&&<Slots/>}{tab==='a'&&<Account onOut={onOut} onKey={()=>setNoKey(false)}/>}
</div></div></main>)}
export default function Admin(){const [auth,setAuth]=useState<boolean|null>(null);
useEffect(()=>{api('/api/admin/me').then(()=>setAuth(true)).catch(()=>setAuth(false))},[]);
const out=useCallback(()=>setAuth(false),[]);
if(auth===null)return <main className="page"><p>Chargement…</p></main>;
return auth?<Panel onOut={out}/>:<Login onIn={()=>setAuth(true)}/>}
