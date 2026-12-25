import {useCallback,useEffect,useState} from 'react';import {CFG,Items} from './Items';import Settings from './Settings';import Prices from './Prices';import Slots from './Slots';import Partners from './Partners';import Overview from './Overview';import Account from './Account';import {Pw,KeyBox} from './Pw';
type Status='pending'|'reviewed'|'completed';
type Q={id:number;full_name:string;phone:string;email:string;event_type:string;event_date:string;location:string;services:string[];message:string;status:Status;created_at:string};
type M={id:number;name:string;email:string;subject:string;message:string;created_at:string};
const api=async(u:string,m='GET',b?:object)=>{const r=await fetch(u,{method:m,headers:{...(b?{'Content-Type':'application/json'}:{}),'X-Requested-With':'ict-admin'},body:b?JSON.stringify(b):undefined});
if(!r.ok)throw new Error(String(r.status));return r.json()};
const ST:Record<Status,string>={pending:'En attente',reviewed:'Examinée',completed:'Terminée'};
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
/* Forgotten password, without e-mail or any outside service: the recovery key (clé de secours) set in « Mon compte »
   or printed by npm run admin:create. Last resort on the computer that runs the site: npm run admin:create again. */
function Recover({onBack}:{onBack:(msg?:string)=>void}){const [err,setErr]=useState(''),[busy,setBusy]=useState(false),[pw,setPw]=useState(''),[pw2,setPw2]=useState(''),[key,setKey]=useState(''),[email,setEmail]=useState('');
const submit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();const d=new FormData(e.currentTarget);setErr('');
if(pw!==pw2)return setErr('Les deux mots de passe ne sont pas identiques.');setBusy(true);
try{const r=await api('/api/admin/recover','POST',{email:d.get('email'),key:d.get('key'),password:pw});setEmail(String(d.get('email')));setKey(r.key)}
catch(x){const m=(x as Error).message;setErr(m==='429'?'Trop de tentatives. Réessayez dans une minute.':m==='400'?'Le nouveau mot de passe doit faire au moins 10 caractères.':'E-mail ou clé de secours incorrect (ou clé déjà utilisée).')}setBusy(false)};
if(key)return(<main className="page"><h1>Mot de passe changé</h1><p className="lead">Votre ancienne clé de secours ne fonctionne plus. Voici la nouvelle :</p>
<KeyBox k={key} email={email} done="Aller à la connexion" onDone={()=>onBack('Mot de passe changé. Connectez-vous avec le nouveau.')}/></main>);
return(<main className="page"><h1>Mot de passe oublié</h1>
<p className="lead">Choisissez un nouveau mot de passe avec votre clé de secours.</p>
<form className="form" onSubmit={submit}>
<div className="f"><label htmlFor="r-email">E-mail de l’administrateur</label><input id="r-email" name="email" type="email" autoComplete="username" required/></div>
<div className="f"><label htmlFor="r-key">Clé de secours (20 caractères, par exemple ABCDE-FGHJK-MNPQR-STUVW)</label><input id="r-key" name="key" autoComplete="off" spellCheck={false} autoCapitalize="characters" required className="mono"/></div>
<Pw id="r-pw" label="Nouveau mot de passe" auto="new-password" min={10} value={pw} onChange={setPw} hint="Au moins 10 caractères. Une phrase courte est plus facile à retenir."/>
<Pw id="r-pw2" label="Confirmer le nouveau mot de passe" auto="new-password" min={10} value={pw2} onChange={setPw2}/>
{err&&<p className="err" role="alert">{err}</p>}
<button className="block btn" disabled={busy}>{busy?'Enregistrement…':'Changer le mot de passe'}</button>
<button type="button" className="linkbtn" onClick={()=>onBack()}>← Retour à la connexion</button></form>
<details className="row help"><summary>Je n’ai pas de clé de secours</summary>
<p>Sur l’ordinateur où le site est installé, ouvrez un terminal dans le dossier du site et tapez :</p><pre>npm run admin:create</pre>
<p>Entrez la même adresse e-mail puis un nouveau mot de passe. Une nouvelle clé de secours s’affiche : notez-la. Sous Windows : ouvrez le dossier du site, tapez <code>cmd</code> dans la barre d’adresse de l’explorateur puis Entrée, et tapez la commande. Vos contenus et photos ne sont pas touchés.</p></details></main>)}
/* Sidebar sections of the admin: Pilotage (overview + requests), Contenus (the 7 content types), Site, Compte. */
const NAVG:[string,[string,string][]][]=[
 ['Pilotage',[['o','Aperçu'],['q','Demandes de devis'],['m','Messages']]],
 ['Contenus',Object.entries(CFG).map(([k,v])=>[k,v.label] as [string,string])],
 ['Site',[['s','Coordonnées'],['p','Tarifs'],['pt','Partenaires'],['ph','Photos et vidéos du site']]],
 ['Compte',[['a','Mon compte']]]];
function Panel({onOut}:{onIn?:void;onOut:()=>void}){
const [tab,setTab]=useState<string>('o'),[qs,setQs]=useState<Q[]>([]),[ms,setMs]=useState<M[]>([]),[flt,setFlt]=useState<'all'|Status>('all'),[del,setDel]=useState<number|null>(null),[err,setErr]=useState('');
const [noKey,setNoKey]=useState(false);useEffect(()=>{api('/api/admin/account').then(a=>setNoKey(!a.hasKey)).catch(()=>{})},[]);
const load=useCallback(async()=>{try{setQs(await api('/api/admin/quotes'));setMs(await api('/api/admin/messages'));setErr('')}catch(x){if((x as Error).message==='401')onOut();else setErr('Chargement impossible. Réessayez.')}},[onOut]);
useEffect(()=>{load()},[load]);
const act=async(f:()=>Promise<unknown>)=>{try{await f();setDel(null);await load()}catch{setErr('Action impossible. Réessayez.')}};
const shown=qs.filter(q=>flt==='all'||q.status===flt),pending=qs.filter(q=>q.status==='pending').length;
return(<main className="page adm"><header className="adm-h"><div><p className="label">ICT.RTV</p><h1>Administration</h1></div><button className="btn line" onClick={async()=>{await api('/api/admin/logout','POST');onOut()}}>Se déconnecter</button></header>
<div className="adm-body">
<nav className="adm-nav" aria-label="Rubriques de l’administration">
 {NAVG.map(([g,items])=>(<div key={g} className="adm-nav-g"><p className="label">{g}</p>{items.map(([k,l])=>(<button key={k} type="button" aria-current={tab===k?'page':undefined} onClick={()=>{setErr('');setTab(k)}}><span>{l}</span>
  {k==='q'&&<span className={'cnt'+(pending?' is-due':'')} title={pending?pending+' en attente':undefined}>{qs.length}</span>}{k==='m'&&<span className="cnt">{ms.length}</span>}</button>))}</div>))}
</nav>
<div className="adm-main">
{noKey&&tab!=='a'&&<p className="banner" role="status">Vous n’avez pas encore de clé de secours : sans elle, un mot de passe oublié ne peut être changé que sur l’ordinateur du site. <button className="linkbtn" onClick={()=>setTab('a')}>En créer une</button></p>}
{err&&<p className="err" role="alert">{err}</p>}
{tab==='o'&&<Overview onTab={t=>{setErr('');setTab(t)}}/>}
{tab==='q'&&<><div className="f"><label htmlFor="flt">Filtrer par statut</label><select id="flt" value={flt} onChange={e=>setFlt(e.target.value as 'all'|Status)}><option value="all">Tous</option>{(Object.keys(ST) as Status[]).map(s=><option key={s} value={s}>{ST[s]}</option>)}</select></div>
{!shown.length&&<p className="note">Aucune demande pour le moment.</p>}
{shown.map(q=>(<details key={q.id} className="row"><summary><strong>{q.full_name}</strong> · {q.event_type} · {q.event_date} <span className={'tag '+q.status}>{ST[q.status]}</span></summary>
<dl className="det"><div><dt>Téléphone</dt><dd>{q.phone}</dd></div><div><dt>E-mail</dt><dd>{q.email||'—'}</dd></div><div><dt>Lieu</dt><dd>{q.location}</dd></div><div><dt>Services</dt><dd>{q.services.join(', ')}</dd></div><div><dt>Message</dt><dd>{q.message||'—'}</dd></div><div><dt>Reçue le</dt><dd>{q.created_at}</dd></div></dl>
<div className="acts"><label>Statut <select value={q.status} onChange={e=>act(()=>api('/api/admin/quotes/'+q.id,'PATCH',{status:e.target.value}))}>{(Object.keys(ST) as Status[]).map(s=><option key={s} value={s}>{ST[s]}</option>)}</select></label>
{del===q.id?<><button className="btn line" onClick={()=>act(()=>api('/api/admin/quotes/'+q.id,'DELETE'))}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDel(null)}>Annuler</button></>:<button className="btn line" onClick={()=>setDel(q.id)}>Supprimer</button>}</div></details>))}</>}
{tab in CFG&&<Items type={tab}/>}
{tab==='m'&&<>{!ms.length&&<p className="note">Aucun message pour le moment.</p>}{ms.map(m=>(<details key={m.id} className="row"><summary><strong>{m.subject}</strong> · {m.name} · {m.created_at}</summary><p><a href={'mailto:'+m.email}>{m.email}</a></p><p>{m.message}</p></details>))}</>}
{tab==='s'&&<Settings/>}{tab==='p'&&<Prices/>}{tab==='pt'&&<Partners/>}{tab==='ph'&&<Slots/>}{tab==='a'&&<Account onOut={onOut} onKey={()=>setNoKey(false)}/>}
</div></div></main>)}
export default function Admin(){const [auth,setAuth]=useState<boolean|null>(null);
useEffect(()=>{api('/api/admin/me').then(()=>setAuth(true)).catch(()=>setAuth(false))},[]);
const out=useCallback(()=>setAuth(false),[]);
if(auth===null)return <main className="page"><p>Chargement…</p></main>;
return auth?<Panel onOut={out}/>:<Login onIn={()=>setAuth(true)}/>}
