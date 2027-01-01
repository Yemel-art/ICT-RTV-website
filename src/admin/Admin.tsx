import '../styles/team.css';
import '../styles/admin.css';
import {useCallback,useEffect,useState} from 'react';import {CFG} from './Items';import Settings from './Settings';import Prices from './Prices';import Creatives from './Creatives';import Slots from './Slots';import Partners from './Partners';import Account from './Account';import Policy from './Policy';import Dashboard from './Dashboard';import Redaction from './Redaction';import Media from './Media';import Tasks from './Tasks';import Team from './Team';import Presence from './Presence';import Reports from './Reports';import Pages from './Pages';import Requests from './Requests';import SearchPalette,{type Pick} from './SearchPalette';import {Pw,KeyBox} from './Pw';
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
/* Nouvelle coquille (lot 1): 6 entrées (Tableau de bord, Rédaction, Médiathèque, Pages du site, Demandes, Réglages),
   recherche globale (Ctrl/Cmd+K), barre inférieure sur mobile, et carte de compte en bas de la barre latérale.
   Le stagiaire ne voit que Tableau de bord, Rédaction, Médiathèque et Mon compte ; les droits sont aussi vérifiés côté serveur. */
const TITLES:Record<string,string>={dashboard:'Tableau de bord',tasks:'Tâches & projets',calendar:'Calendrier',team:'Équipe',presence:'Présence',reports:'Rapports',redaction:'Rédaction',media:'Médiathèque',pages:'Pages du site',slots:'Photos et vidéos du site',requests:'Demandes',settings:'Réglages',account:'Mon compte'};
const SETTINGS_TABS:[string,string][]=[['s','Coordonnées et réseaux'],['pe','Politique éditoriale'],['cr','Créatifs (textes)'],['p','Tarifs'],['pt','Partenaires']];
const initials=(n:string)=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'?';
function Panel({onOut}:{onIn?:void;onOut:()=>void}){
 const [me,setMe]=useState<Me|null>(null),[tab,setTab]=useState<string>('dashboard'),[settingsSub,setSettingsSub]=useState('s'),[requestsSub,setRequestsSub]=useState<'quotes'|'messages'>('quotes');
 const [redTarget,setRedTarget]=useState<{type:string;q:string;stamp:number}|null>(null),[pageTarget,setPageTarget]=useState<{key:string;stamp:number}|null>(null),[mediaTarget,setMediaTarget]=useState<{q:string;stamp:number}|null>(null),[reqTarget,setReqTarget]=useState<{sub:string;stamp:number}|null>(null);
 const [searchOpen,setSearchOpen]=useState(false),[more,setMore]=useState(false),[badge,setBadge]=useState({pending:0,requests:0,slotsMissing:0}),[err,setErr]=useState('');
 const [noKey,setNoKey]=useState(false);useEffect(()=>{api('/api/admin/account').then(a=>setNoKey(!a.hasKey)).catch(()=>{})},[]);
 useEffect(()=>{api('/api/admin/me').then(setMe).catch(x=>{if((x as Error).message==='401')onOut()})},[onOut]);
 const role=me?.role||'intern',isAdminRole=role==='admin';
 useEffect(()=>{if(!me)return;fetch('/api/admin/overview',{headers:{'X-Requested-With':'ict-admin'}}).then(r=>r.ok?r.json():null).then(o=>{if(o)setBadge({pending:(o.pending||[]).length,requests:isAdminRole?(o.quotes?.pending||0)+(o.messages?.unhandled||0):0,slotsMissing:isAdminRole?Math.max(0,(o.slots?.used||0)-(o.slots?.filled||0)):0})}).catch(()=>{})},[tab,me,isAdminRole]);
 useEffect(()=>{if(!me)return;const allowed=isAdminRole?['dashboard','tasks','calendar','team','presence','reports','redaction','media','pages','slots','requests','settings','account']:['dashboard','tasks','calendar','team','presence','reports','redaction','media','account'];if(!allowed.includes(tab))setTab('dashboard')},[me,tab,isAdminRole]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearchOpen(o=>!o)}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[]);
 const logout=async()=>{try{await api('/api/admin/logout','POST')}catch{}onOut()};
 const go=(t:string,opts?:{slotId?:string})=>{
  setErr('');setMore(false);
  if(t==='o'||t==='dashboard'||t===''){setTab('dashboard');return}
  if(t==='a'||t==='account'){setTab('account');return}
  if(t==='media'){setTab('media');return}
  if(t==='pages'){setPageTarget(null);setTab('pages');return}
  if(t==='ph'||t==='slots'){if(isAdminRole)setTab('slots');return}
  if(t==='settings'){if(isAdminRole){setSettingsSub('s');setTab('settings')}return}
  if(t==='requests'){if(isAdminRole){setRequestsSub('quotes');setTab('requests')}return}
  if(t==='redaction'){setTab('redaction');return}
  if(t==='tasks'){setTab('tasks');return}
  if(t==='calendar'){setTab('calendar');return}
  if(t==='team'){setTab('team');return}
  if(t==='presence'){setTab('presence');return}
  if(t==='reports'){setTab('reports');return}
  if(t==='q'){if(isAdminRole){setRequestsSub('quotes');setTab('requests')}return}
  if(t==='m'){if(isAdminRole){setRequestsSub('messages');setTab('requests')}return}
  if(['s','pe','cr','p','pt'].includes(t)){if(isAdminRole){setSettingsSub(t);setTab('settings')}return}
  if(CFG[t]){setRedTarget({type:t,q:'',stamp:Date.now()});setTab('redaction');return}
 };
 const onPick=(p:Pick)=>{
  if(p.kind==='item'){setRedTarget({type:p.value.type,q:'',stamp:Date.now()});setTab('redaction')}
  else if(p.kind==='media'){setMediaTarget({q:'',stamp:Date.now()});setTab('media')}
  else if(p.kind==='page'){setPageTarget({key:p.value.key,stamp:Date.now()});setTab('pages')}
  else if(p.kind==='slot'){setPageTarget({key:p.value.page,stamp:Date.now()});setTab('pages')}
  else if(p.kind==='quote'){setRequestsSub('quotes');setReqTarget({sub:'quotes',stamp:Date.now()});setTab('requests')}
  else if(p.kind==='message'){setRequestsSub('messages');setReqTarget({sub:'messages',stamp:Date.now()});setTab('requests')}
 };
 const navMain:([string,string,string?])[]=[['dashboard','Tableau de bord'],['tasks','Tâches & projets'],['calendar','Calendrier'],['redaction','Rédaction',badge.pending?String(badge.pending):undefined],['presence','Présence'],['reports','Rapports'],['media','Médiathèque'],['team','Équipe'],...(isAdminRole?[['pages','Pages du site'],['requests','Demandes',badge.requests?String(badge.requests):undefined],['settings','Réglages']] as [string,string,string?][]:[])];
  const navBottom:([string,string,string?])[]=[['dashboard','Tableau'],['tasks','Tâches'],['redaction','Rédaction',badge.pending?String(badge.pending):undefined],['media','Médias']];
 const active=(k:string)=>tab===k||(k==='pages'&&tab==='slots');
 return(<div className="adm-shell adm">
  <aside className="adm-side">
   <a className="adm-brand" href="/admin" onClick={e=>{e.preventDefault();go('dashboard')}} aria-label="Administration ICT.RTV — Tableau de bord"><img src="/brand/logo-avatar.png" alt="" width={34} height={34}/><span><strong>ICT.RTV</strong><small>Administration</small></span></a>
   <nav className="adm-snav" aria-label="Navigation principale">
    <p className="label">Espace de travail</p>
    {navMain.map(([k,l,n])=><button key={k} type="button" aria-current={active(k)?'page':undefined} onClick={()=>go(k)}><span>{l}</span>{n&&<span className="cnt is-due" title={k==='redaction'?n+' contenu(s) à valider':n+' demande(s) en attente'}>{n}</span>}</button>)}
   </nav>
   <div className="adm-sidecard">
    <div className="who"><span className="avatar" aria-hidden="true">{initials(me?.displayName||me?.email||'')}</span><div><strong>{me?.displayName||'…'}</strong><span>{isAdminRole?'Administrateur principal':'Stagiaire'}</span></div></div>
    <div className="adm-sidelinks"><button type="button" className="linkbtn" onClick={()=>go('account')}>Mon compte</button><a href="/fr" target="_blank" rel="noreferrer">Voir le site ↗</a><button type="button" className="linkbtn" onClick={logout}>Se déconnecter</button></div>
   </div>
  </aside>
  <div className="adm-content">
   <header className="adm-topbar">
    <a className="adm-brand m" href="/admin" onClick={e=>{e.preventDefault();go('dashboard')}}><img src="/brand/logo-avatar.png" alt="" width={30} height={30}/><span><strong>ICT.RTV</strong></span></a>
    <nav className="adm-crumb" aria-label="Fil d’Ariane"><span>Administration</span><span aria-hidden="true">›</span><strong>{tab==='settings'?'Réglages · '+ (SETTINGS_TABS.find(([k])=>k===settingsSub)?.[1]||''):TITLES[tab]||''}</strong></nav>
    <button type="button" className="adm-gsearch" onClick={()=>setSearchOpen(true)} aria-label="Recherche globale (Ctrl K)"><span>Rechercher un article, un média, une page…</span><kbd>Ctrl K</kbd></button>
    <div className="adm-tbactions"><button type="button" className="btn" onClick={()=>go('news')}>+ Nouvel article</button><span className="adm-tbuser" title={me?.email}><span className="avatar sm" aria-hidden="true">{initials(me?.displayName||me?.email||'')}</span><span>{String(me?.displayName||'').split(' ')[0]}</span></span></div>
   </header>
   <main className="adm-main" id="main">
    {noKey&&tab!=='account'&&<p className="banner" role="status">Vous n’avez pas encore de clé de secours : sans elle, un mot de passe oublié ne peut être changé que sur l’ordinateur du site. <button type="button" className="linkbtn" onClick={()=>setTab('account')}>En créer une</button></p>}
    {!isAdminRole&&me&&tab==='dashboard'&&<p className="note">Compte stagiaire : vous pouvez rédiger vos brouillons, envoyer des images et demander leur publication. La publication, les réglages, les demandes et les comptes sont réservés à l’administrateur principal.</p>}
    {err&&<p className="err" role="alert">{err}</p>}
    {tab==='dashboard'&&<Dashboard me={me} onTab={go}/>}
    {tab==='tasks'&&<Tasks me={me}/>}
    {tab==='calendar'&&<Tasks me={me} initialView="calendar"/>}
    {tab==='team'&&<Team me={me}/>}
    {tab==='presence'&&<Presence me={me}/>}
    {tab==='reports'&&<Reports me={me}/>}
    {tab==='redaction'&&<Redaction role={role} uid={me?.id??null} target={redTarget}/>}
    {tab==='media'&&<Media role={role} target={mediaTarget} onOpen={o=>{if(o.kind==='item'){setRedTarget({type:o.type,q:'',stamp:Date.now()});setTab('redaction')}else if(o.kind==='slot'){setPageTarget({key:o.page,stamp:Date.now()});setTab('pages')}else{setSettingsSub(o.tab);setTab('settings')}}}/>}
    {isAdminRole&&tab==='pages'&&<Pages onTab={go} target={pageTarget}/>}
    {isAdminRole&&tab==='slots'&&<div className="pages-adm"><p><button type="button" className="btn line" onClick={()=>{setPageTarget(null);setTab('pages')}}>← Retour aux pages du site</button></p><Slots/></div>}
    {isAdminRole&&tab==='requests'&&<Requests onOut={onOut} sub={requestsSub} target={reqTarget}/>}
    {isAdminRole&&tab==='settings'&&<div className="settings-hub">
      <header className="page-head"><div><p className="label">Configuration</p><h1>Réglages</h1><p className="note">Coordonnées, politique éditoriale, textes des Créatifs, tarifs et partenaires. Les textes et photos par page sont dans Pages du site ; les comptes dans Mon compte.</p></div></header>
      <div className="tabs" role="tablist" aria-label="Rubriques des réglages">{SETTINGS_TABS.map(([k,l])=><button key={k} role="tab" aria-selected={settingsSub===k} aria-pressed={settingsSub===k} onClick={()=>setSettingsSub(k)}>{l}</button>)}<button type="button" role="tab" aria-selected={false} onClick={()=>setTab('account')}>Comptes ↗</button></div>
      {settingsSub==='s'&&<Settings/>}{settingsSub==='pe'&&<Policy/>}{settingsSub==='cr'&&<Creatives/>}{settingsSub==='p'&&<Prices/>}{settingsSub==='pt'&&<Partners/>}
     </div>}
    {tab==='account'&&<Account onOut={onOut} onKey={()=>setNoKey(false)} onTeam={()=>setTab('team')}/>}
   </main>
  </div>
  <nav className="adm-bottom" aria-label="Navigation mobile">
   {navBottom.map(([k,l,n])=><button key={k} type="button" aria-current={active(k)?'page':undefined} onClick={()=>go(k)}><span>{l}</span>{n&&<span className="cnt is-due">{n}</span>}</button>)}
   {!isAdminRole&&<button type="button" aria-current={tab==='account'?'page':undefined} onClick={()=>go('account')}><span>Compte</span></button>}
   <button type="button" onClick={()=>setMore(true)}><span>Plus</span></button>
  </nav>
  {more&&<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)setMore(false)}}><div className="adm-more" role="dialog" aria-modal="true" aria-label="Plus de rubriques"><header><strong>Plus</strong><button type="button" className="btn line" onClick={()=>setMore(false)}>Fermer</button></header>
   <button type="button" className="btn line" onClick={()=>go('calendar')}>Calendrier</button>
   <button type="button" className="btn line" onClick={()=>go('presence')}>Présence</button>
   <button type="button" className="btn line" onClick={()=>go('reports')}>Rapports</button>
   <button type="button" className="btn line" onClick={()=>go('team')}>Équipe</button>
   {isAdminRole&&<><button type="button" className="btn line" onClick={()=>go('pages')}>Pages du site</button><button type="button" className="btn line" onClick={()=>go('requests')}>Demandes</button><button type="button" className="btn line" onClick={()=>go('settings')}>Réglages</button></>}
   <button type="button" className="btn line" onClick={()=>go('account')}>Mon compte</button><a className="btn line" href="/fr" target="_blank" rel="noreferrer">Voir le site ↗</a><button type="button" className="btn line" onClick={logout}>Se déconnecter</button></div></div>}
  <SearchPalette open={searchOpen} onClose={()=>setSearchOpen(false)} onPick={onPick}/>
 </div>)}
export default function Admin(){const [auth,setAuth]=useState<boolean|null>(null);
useEffect(()=>{api('/api/admin/me').then(()=>setAuth(true)).catch(()=>setAuth(false))},[]);
const out=useCallback(()=>setAuth(false),[]);
if(auth===null)return <main className="page"><p>Chargement…</p></main>;
return auth?<Panel onOut={out}/>:<Login onIn={()=>setAuth(true)}/>}
