import {useCallback,useEffect,useState} from 'react';import Cropper from './Cropper';import MediaPicker from './MediaPicker';import Editor from './Editor';import {uploadMedia,UploadBar,useObjectUrl} from './upload';import type {UploadProgress} from './upload';import {ytId} from '../yt';
type Fd={k:string;l:string;i18n?:boolean;area?:boolean};type Media={id:number;path:string;thumb?:string|null;credit?:string}|null;
type Item={id:number;slug:string;published:boolean;date?:string|null;live?:boolean;live_at?:string|null;status?:string;rev?:number;created_by?:number|null;updated_at?:string|null;review_comment?:string|null;submitted_at?:string|null;hasRevision?:boolean;readOnly?:boolean;views?:number;media:Media;data:Record<string,any>};
type AuthorOpt={slug:string;name:string;role?:{fr?:string;en?:string}};
type Role='admin'|'intern';
const ALT:Fd={k:'image_alt',l:'Texte alternatif de l’image (accessibilité, SEO)',i18n:true};
/* New uploads are images only (cleaned to WebP by the server); videos are YouTube links (video_url) on podcasts, shows and events. */
export const CFG:Record<string,{label:string;fields:Fd[];date?:string;dt?:boolean}>={
 news:{label:'Actualités',date:'Date de publication',fields:[{k:'title',l:'Titre',i18n:true},{k:'excerpt',l:'Extrait',i18n:true,area:true},{k:'body',l:'Texte complet',i18n:true,area:true},{k:'category',l:'Catégorie',i18n:true},ALT]},
 events:{label:'Événements',date:'Date et heure',dt:true,fields:[{k:'title',l:'Titre',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'location',l:'Lieu'},{k:'link',l:'Lien d’inscription ou d’information (facultatif)'},{k:'video_url',l:'Lien YouTube (facultatif)'},ALT]},
 podcasts:{label:'Podcasts',date:'Date de publication',fields:[{k:'title',l:'Titre',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'video_url',l:'Lien YouTube (facultatif)'},ALT]},
 team:{label:'Équipe',fields:[{k:'nickname',l:'Surnom (facultatif, affiché en grand)'},{k:'name',l:'Nom complet (affiché en petit sous le surnom)'},{k:'role',l:'Fonction',i18n:true},{k:'bio',l:'Biographie',i18n:true,area:true},{k:'link',l:'Lien (facultatif)'},ALT]},
 stats:{label:'Statistiques',fields:[{k:'label',l:'Libellé',i18n:true},{k:'value',l:'Valeur (nombre)'},{k:'suffix',l:'Suffixe (%, +, … facultatif)'},{k:'source',l:'Source du chiffre (obligatoire : nom, date)'}]},
 radio:{label:'Programmes',fields:[{k:'title',l:'Titre du programme',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'presenters',l:'Présentateurs (facultatif)'},{k:'schedule',l:'Horaire (facultatif, par exemple Samedi 15 h)',i18n:true},ALT]},
 shows:{label:'Émissions',fields:[{k:'name',l:'Nom de l’émission (comme sur l’accueil, pour relier la carte à sa page)'},{k:'description',l:'Description (paragraphes séparés par une ligne vide)',i18n:true,area:true},{k:'presenters',l:'Présentateurs (facultatif)'},{k:'schedule',l:'Horaire de diffusion (facultatif)',i18n:true},{k:'video_url',l:'Lien YouTube de la bande-annonce ou d’un épisode (facultatif)'},ALT]}};
const H={'X-Requested-With':'ict-admin'};
/* Where an item's picture shows on the site, and its shape there. News pictures: 16:9, 1200 × 675 px minimum. */
const WHERE:Record<string,[string,string]>={news:['Page Actualités (liste et article)','16/9'],events:['Page Événements','3/2'],podcasts:['Page Podcasts : vignette (image) ou lecteur YouTube (lien)','16/9'],team:['Page Notre équipe : portrait','4/5'],shows:['Page Média, chapitre Émissions (liste, puis recadrée en 16:9 en haut de la page de l’émission)','3/2'],radio:['Page Média, chapitre Programmes','3/2'],stats:['Non affichée (les statistiques sont du texte)','3/2']};
const NEWS_MIN_W=1200,NEWS_MIN_H=675;
const ERR:Record<string,string>={sources:'Une source saisie est incomplète ou son URL n’est pas en https://… Vérifiez le nom/titre et l’URL.',author:'Choisissez un auteur.',image:'Choisissez une image pour cette actualité.',image_size:'Image trop petite : 1200 × 675 px minimum, sans agrandir l’image.',image_ratio:'Image non conforme : recadrage 16:9 obligatoire pour une actualité.',missing:'Champs manquants pour soumettre ou publier.',youtube:'Lien YouTube non reconnu. Collez un lien youtube.com/watch?v=…, youtu.be/… ou youtube.com/shorts/… (ou l’identifiant à 11 caractères).',invalid:'Données invalides.',conflict:'Ce contenu a été modifié ailleurs (conflit de version). Rechargez la liste sans écraser.',forbidden:'Action non autorisée pour votre rôle.'};
const isVid=(p:string)=>/\.mp4$/i.test(p);
const Pv=({m,ratio,tag}:{m:NonNullable<Media>;ratio:string;tag:string})=><figure className="slot-pv" style={{aspectRatio:ratio}}>{isVid(m.path)?<video src={m.path} controls preload="metadata"/>:<a href={m.path} target="_blank" rel="noreferrer"><img src={m.thumb||m.path} alt="Aperçu" decoding="async"/></a>}<figcaption className="slot-badge">{tag}</figcaption></figure>;
const call=async(u:string,m:string,b?:object)=>{const r=await fetch(u,{method:m,headers:b?{...H,'Content-Type':'application/json'}:H,body:b?JSON.stringify(b):undefined});let j:any={};try{j=await r.json()}catch{}return {ok:r.ok,status:r.status,json:j}};
const emptySource=()=>({name:'',title:'',url:'',date:''});
const missingMsg=(j:any)=>j?.fields?.length?'Champs manquants : '+j.fields.map((x:any)=>x.label).join(', ')+'.':ERR.missing;
const STATUS_LABEL:Record<string,string>={draft:'Brouillon',pending:'À valider',changes:'À corriger',published:'Publié'};
const HIST_LABEL:Record<string,string>={created:'Créé',revised:'Modifié (révision)',submitted:'Soumis à validation',published:'Publié',changes_requested:'Corrections demandées',unpublished:'Dépublié',deleted:'Supprimé'};
function statusOf(i:Item):[string,string]{
 if(i.readOnly)return ['Publié','completed'];
 if(i.live_at&&i.status&&i.status!=='published')return ['Modification en cours · en ligne inchangée ('+(STATUS_LABEL[i.status]||i.status)+')','pending'];
 if(i.live_at||i.status==='published')return ['Publié','completed'];
 return [STATUS_LABEL[i.status||'draft']||'Brouillon','pending'];
}
function Form({type,item,onDone}:{type:string;item:Item|null;onDone:()=>void}){const c=CFG[type],ratio=WHERE[type]?.[1]||'3/2',isNews=type==='news',isNew=!item,hasYt=c.fields.some(f=>f.k==='video_url');
const [lang,setLang]=useState<'en'|'fr'>('fr'),[data,setData]=useState<Record<string,any>>(()=>({...(item?.data||{}),...(isNews&&!item?.data?.author?{author:'redaction-ictrtv'}:{})})),[date,setDate]=useState(item?.date||''),
[media,setMedia]=useState<Media>(item?.media||null),[credit,setCredit]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[del,setDel]=useState(false),[crop,setCrop]=useState<File|null>(null),[pickLib,setPickLib]=useState(false);
const [localFile,setLocalFile]=useState<File|null>(null),localUrl=useObjectUrl(localFile),[prog,setProg]=useState<UploadProgress|null>(null);
const [authors,setAuthors]=useState<AuthorOpt[]>([{slug:'redaction-ictrtv',name:'Rédaction ICT.RTV'}]);
const [sources,setSources]=useState<{name:string;title:string;url:string;date:string}[]>(()=>{const s=Array.isArray(item?.data?.sources)?item!.data!.sources:[];return s.length?s.map((x:any)=>({name:String(x?.name||''),title:String(x?.title||''),url:String(x?.url||''),date:String(x?.date||'')})):[emptySource()]});
useEffect(()=>{if(!isNews)return;fetch('/api/admin/items/team',{headers:H}).then(r=>r.json()).then((list:any[])=>{const opts:AuthorOpt[]=list.map(x=>({slug:x.slug,name:String(x.data?.name||x.slug),role:x.data?.role}));if(!opts.some(o=>o.slug==='redaction-ictrtv'))opts.unshift({slug:'redaction-ictrtv',name:'Rédaction ICT.RTV'});setAuthors(opts)}).catch(()=>{})},[isNews]);
const get=(f:Fd)=>f.i18n?(data[f.k]?.[lang]||''):(data[f.k]||'');
const set=(f:Fd,v:string)=>setData(d=>({...d,[f.k]:f.i18n?{...d[f.k],[lang]:v}:v}));
const up=async(file:File)=>{setBusy(true);setErr('');setLocalFile(file);setProg({phase:'upload',percent:0});
try{const md=await uploadMedia(file,credit,setProg);setMedia({id:md.id,path:md.path,thumb:md.thumb,credit:md.credit});setLocalFile(null);setProg(null)}
catch(x){setErr((x as Error).message||'Téléversement impossible.');setLocalFile(null);setProg(null)}setBusy(false)};
const cleanSrc=()=>sources.map(s=>({name:s.name.trim(),title:s.title.trim(),url:s.url.trim(),date:s.date.trim()})).filter(s=>s.name||s.title||s.url||s.date);
const save=async()=>{setBusy(true);setErr('');
 const body:any={data,date,mediaId:media?.id};
 if(isNews){const cs=cleanSrc();if(cs.some(s=>(!s.name&&!s.title)||(s.url&&!/^https?:\/\/\S+$/i.test(s.url)))){setErr(ERR.sources);setBusy(false);return}
  body.data={...data,sources:cs,author:String(data.author||'redaction-ictrtv')}}
 /* Optional YouTube link (podcasts, shows, events): validated here and again on the server. */
 if(hasYt){const u=String(data.video_url||'').trim();if(u&&!ytId(u)){setErr(ERR.youtube);setBusy(false);return}body.data={...(body.data||data),video_url:u}}
 if(item)body.rev=item.rev??0;
 try{const url=item?`/api/admin/items/${type}/${item.id}`:'/api/admin/items/'+type;
  const r=await fetch(url,{method:item?'PUT':'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok){let j:any={};try{j=await r.json()}catch{};setErr(j.error==='conflict'?ERR.conflict:j.error==='missing'?missingMsg(j):ERR[j.error]||j.message||'Enregistrement impossible.');setBusy(false);return}
  onDone()}catch{setErr('Enregistrement impossible.')}setBusy(false)};
const remove=async()=>{const r=await call(`/api/admin/items/${type}/${item!.id}`,'DELETE');if(!r.ok){setErr(r.json.message||ERR[r.json.error]||'Suppression impossible.');return}onDone()};
const srcRow=(i:number,k:'name'|'title'|'url'|'date',label:string,ph?:string)=><div className="f"><label htmlFor={`s-${k}-${i}`}>{label}</label><input id={`s-${k}-${i}`} value={sources[i][k]} placeholder={ph} onChange={e=>setSources(a=>a.map((s,j)=>j===i?{...s,[k]:e.target.value}:s))}/></div>;
return(<div className="form edit"><h2>{item?'Modifier':'Nouveau'} · {c.label}</h2>
{item?.live_at&&<p className="banner" role="status">Version en ligne inchangée : enregistrer crée une nouvelle version (révision) qui ne remplace la version publique qu’après publication par l’administrateur principal.</p>}
{item?.status==='changes'&&item.review_comment&&<p className="banner" role="alert"><strong>À corriger :</strong> {item.review_comment}</p>}
{item?.readOnly&&<p className="note">Contenu publié par un autre auteur : lecture seule.</p>}
<div className="tabs" role="group" aria-label="Langue modifiée">{(['fr','en'] as const).map(l=><button key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l==='fr'?'Français':'English'}</button>)}</div>
<p className="note">Le français est obligatoire ; l’anglais est facultatif (la version anglaise n’est publiée que si elle est complète). Les champs peuvent rester incomplets dans un brouillon : ils sont vérifiés avant « Demander la publication » ou « Publier ».</p>
{c.fields.map(f=>(<div className="f" key={f.k}><label htmlFor={'f-'+f.k}>{f.l}{f.i18n?` (${lang.toUpperCase()})`:''}</label>
{f.area?<textarea id={'f-'+f.k} rows={f.k==='body'?10:4} value={get(f)} onChange={e=>set(f,e.target.value)}/>:<input id={'f-'+f.k} value={get(f)} onChange={e=>set(f,e.target.value)} placeholder={f.k==='video_url'?'https://www.youtube.com/watch?v=…':undefined} inputMode={f.k==='video_url'?'url':undefined} spellCheck={f.k==='video_url'?false:undefined}/>}
{f.k==='video_url'&&(<> <p className="note">Collez le lien de la vidéo publiée sur YouTube (youtube.com/watch?v=…, youtu.be/… ou youtube.com/shorts/…). Le lecteur ne se charge qu’au clic du visiteur, via youtube-nocookie.com (sans cookie publicitaire).</p>
 {String(get(f)).trim()&&!ytId(String(get(f)))&&<p className="err" role="alert">Lien YouTube non reconnu.</p>}</>)}</div>))}
{isNews&&<div className="f"><label htmlFor="a-author">Auteur</label>
 <select id="a-author" value={String(data.author||'redaction-ictrtv')} onChange={e=>setData(d=>({...d,author:e.target.value}))}>
  {authors.map(a=><option key={a.slug} value={a.slug}>{a.name}{a.role?.fr?` — ${a.role.fr}`:''}</option>)}
 </select>
 <p className="note">Les biographies viennent de « Équipe » ; « Rédaction ICT.RTV » sert aux articles collectifs.</p></div>}
{isNews&&<fieldset><legend>Sources (au moins une pour soumettre ou publier)</legend>
 {sources.map((_,i)=>(<div key={i} style={{borderTop:'1px solid var(--line)',paddingTop:'.7rem',marginTop:'.7rem'}}>
  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'.6rem'}}>
   {srcRow(i,'name','Nom de la source','ex. ICT.RTV, RFI, Campus…')}
   {srcRow(i,'title','Titre','Titre du reportage ou de l’article')}
   {srcRow(i,'url','URL (facultative)','https://…')}
   {srcRow(i,'date','Date (facultative)','ex. 27 décembre 2026')}
  </div>
  {sources.length>1&&<button type="button" className="btn line" onClick={()=>setSources(a=>a.filter((_,j)=>j!==i))}>Retirer cette source</button>}
 </div>))}
 <button type="button" className="btn line" onClick={()=>setSources(a=>[...a,{name:'',title:'',url:'',date:''}])}>+ Ajouter une source</button>
 <p className="note">« Reportage de terrain ICT.RTV » est accepté comme nom de source (URL facultative).</p></fieldset>}
{c.date&&<div className="f"><label htmlFor="dt">{c.date}</label><input id="dt" type={c.dt?'datetime-local':'date'} value={date} onChange={e=>setDate(e.target.value)}/></div>}
<fieldset><legend>Image (JPEG, PNG, WebP)</legend>
<p className="slot-where">Où elle apparaît : {WHERE[type]?.[0]||'sur la page de cet élément'}. Format affiché {ratio.replace('/',':')}.{isNews?' Minimum 1200 × 675 px, sans agrandir une image trop petite ; les anciennes images ne sont pas recadrées.':''} Une photo choisie s’ouvre d’abord dans un cadre de recadrage à ce format (glisser, zoom, rotation, miroir) ; son aperçu s’affiche immédiatement avec la barre de progression, puis le serveur la convertit en WebP sans métadonnées. Les vidéos ne sont plus hébergées sur le site : publiez sur YouTube et collez le lien{hasYt?' dans le champ « Lien YouTube »':''}.</p>
{item?.media&&isVid(item.media.path)&&<p className="note">Ancienne vidéo hébergée sur le site : elle reste lisible et n’est pas supprimée.</p>}
<div className="slot-media">{item?.media&&(localFile||media?.id!==item.media.id)&&<><div><p className="label">Actuellement{item.live_at?' sur le site':' (brouillon)'}</p><Pv m={item.media} ratio={ratio} tag={item.live_at?'En ligne':'Brouillon'}/></div><span className="slot-arrow" aria-hidden="true">→</span></>}
{localUrl?<div><p className="label">Nouvelle · en cours d’envoi (aperçu immédiat)</p><figure className="slot-pv k-new" style={{aspectRatio:ratio}}><img src={localUrl} alt="Nouvelle photo en cours d’envoi"/><figcaption className="slot-badge">Envoi en cours</figcaption></figure><UploadBar progress={prog} label="Envoi de la photo"/></div>
:media?<div><p className="label">{item?.media&&media.id===item.media.id?(item.live_at?'Actuellement sur le site':'Actuellement (brouillon)'):'Nouvelle · en ligne après enregistrement et publication'}</p><Pv m={media} ratio={ratio} tag={item?.media&&media.id===item.media.id?(item.live_at?'En ligne':'Brouillon'):'Pas encore enregistrée'}/>{media.credit&&<p className="note">Crédit : {media.credit}</p>}</div>
:<div><p className="label">{item?.media?'Retirée · effectif après enregistrement':'Aucune image'}</p><figure className="slot-pv k-none" style={{aspectRatio:ratio}}><div className="slot-empty"><span className="label">Rien ici</span></div></figure></div>}</div>
<div className="f"><label htmlFor="cr">Crédit photo (saisir avant de choisir le fichier)</label><input id="cr" value={credit} onChange={e=>setCredit(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
<div className="acts"><label className="btn file">{media?'Remplacer…':'Choisir un fichier…'}<input type="file" aria-label="Choisir un fichier" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f){if(/^image\/(jpeg|png|webp)$/.test(f.type))setCrop(f);else setErr('Format refusé (JPEG, PNG ou WebP). Publiez sur YouTube et collez le lien.')}e.target.value=''}}/></label>
<button type="button" className="btn line" disabled={busy} onClick={()=>setPickLib(true)}>Choisir dans la médiathèque</button>
{media&&<button type="button" className="btn line" onClick={()=>setMedia(null)}>Retirer</button>}{item?.media&&media?.id!==item.media.id&&<button type="button" className="btn line" onClick={()=>setMedia(item.media)}>Revenir à l’actuelle</button>}</div></fieldset>
{err&&<p className="err" role="alert">{err}</p>}
<div className="acts"><button className="block btn" disabled={busy} onClick={save}>{busy?'Enregistrement…':'Enregistrer'}</button><button className="btn line" onClick={onDone}>Annuler</button>
{item&&(del?<><button className="btn line" onClick={remove}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDel(false)}>Non</button></>:<button className="btn line" onClick={()=>setDel(true)}>Supprimer</button>)}</div>
{crop&&<Cropper file={crop} ratio={ratio} label={c.label} minW={isNews?NEWS_MIN_W:undefined} minH={isNews?NEWS_MIN_H:undefined} requireAspect={isNews} allowFormats={!isNews} onCancel={()=>setCrop(null)} onDone={({file})=>{setCrop(null);up(file)}}/>}
<MediaPicker open={pickLib} onClose={()=>setPickLib(false)} title="Choisir une image dans la médiathèque" onPick={m=>{setErr('');setMedia({id:m.id,path:m.path,thumb:m.thumb,credit:m.credit})}}/></div>)}
export function Items({type,role='admin',uid=null,query='',page=1,onPage}:{type:string;role?:Role;uid?:number|null;query?:string;page?:number;onPage?:(p:number)=>void}){const c=CFG[type],[list,setList]=useState<Item[]>([]),[meta,setMeta]=useState<{total:number;page:number;pageSize:number;pages:number}|null>(null),[ed,setEd]=useState<Item|'new'|null>(null),[err,setErr]=useState(''),[ok,setOk]=useState(''),[busyId,setBusyId]=useState<number|null>(null),[delId,setDelId]=useState<number|null>(null),[rc,setRc]=useState<{id:number;comment:string}|null>(null),[hist,setHist]=useState<{id:number;rows:any[]|null}|null>(null);
const load=useCallback(async()=>{try{const r=await fetch('/api/admin/items/'+type+(query?'?'+query:''),{headers:H});if(!r.ok)throw 0;const j=await r.json();if(Array.isArray(j)){setList(j);setMeta(null)}else{setList(Array.isArray(j.items)?j.items:[]);setMeta({total:j.total||0,page:j.page||1,pageSize:j.pageSize||10,pages:j.pages||1})}setErr('')}catch{setErr('Chargement impossible.')}},[type,query]);
useEffect(()=>{setEd(null);setOk('');setHist(null);setRc(null);load()},[load]);
const nm=(i:Item)=>{const d=i.data,t=d.title||d.name||d.label;return typeof t==='string'?t:(t?.fr||t?.en||'(sans titre)')};
const fail=(r:{status:number;json:any})=>{if(r.status===422&&r.json?.fields?.length)setErr(missingMsg(r.json));else if(r.status===409&&r.json?.error==='conflict')setErr(ERR.conflict);else if(r.status===409&&r.json?.error==='invalid_state')setErr('Cette action n’est pas possible dans l’état actuel du contenu.');else setErr(r.json?.message||ERR[r.json?.error]||'Action impossible. Réessayez.')};
const action=async(i:Item,path:string,body?:object,okMsg?:string)=>{setBusyId(i.id);setErr('');setOk('');try{const r=await call(`/api/admin/items/${type}/${i.id}/${path}`,'POST',{...(body||{}),rev:i.rev});if(!r.ok){fail(r);return}if(okMsg)setOk(okMsg);await load()}catch{setErr('Action impossible. Réessayez.')}setBusyId(null)};
const removeItem=async(i:Item)=>{setBusyId(i.id);setErr('');setOk('');try{const r=await call(`/api/admin/items/${type}/${i.id}`,'DELETE');if(!r.ok){fail(r);return}setDelId(null);await load()}catch{setErr('Suppression impossible.')}setBusyId(null)};
const showHistory=async(i:Item)=>{setErr('');if(hist?.id===i.id){setHist(null);return}try{const r=await call(`/api/admin/items/${type}/${i.id}/history`,'GET');if(!r.ok){fail(r);return}setHist({id:i.id,rows:Array.isArray(r.json)?r.json:[]})}catch{setErr('Historique indisponible.')}};
const fmtDate=(s?:string|null)=>{if(!s)return '';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
if(ed)return type==='news'?<Editor item={ed==='new'?null:ed} role={role} uid={uid} onDone={()=>{setEd(null);load()}}/>:<Form type={type} item={ed==='new'?null:ed} onDone={()=>{setEd(null);load()}}/>;
return(<><div className="red-actions"><button className="btn" onClick={()=>setEd('new')}>{type==='news'?'Nouvel article':'+ Ajouter'}</button>{role==='admin'&&type==='news'&&<span className="note">Rédigez un brouillon puis publiez ou soumettez-le à validation.</span>}</div>
{role==='intern'&&<p className="note">Vos brouillons sont privés. « Demander la publication » envoie le contenu à l’administrateur principal ; il peut le publier ou demander des corrections.</p>}
{err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}{!list.length&&<p className="note">Rien pour le moment.</p>}
{list.map(i=>{const own=role==='admin'||i.created_by===uid,readOnly=!!i.readOnly,st=statusOf(i),status=i.status||'draft';
 const canEdit=!readOnly&&own&&(role==='admin'||['draft','changes','published'].includes(status));
 const canSubmit=!readOnly&&own&&['draft','changes'].includes(status);
 const canDelete=!readOnly&&(role==='admin'||(own&&!i.live_at));
 return(<div className="item-row-wrap" key={i.id}>
 <div className="row item-row"><span className="item-th">{i.media?(isVid(i.media.path)?<video src={i.media.path} muted preload="metadata"/>:<img src={i.media.thumb||i.media.path} alt="" loading="lazy" decoding="async"/>):<span className="label">—</span>}</span><strong>{nm(i)}</strong> <span className={'tag '+st[1]}>{st[0]}</span>{type==='news'&&i.data?.featured&&<span className="tag">À la une</span>}{type==='news'&&i.data?.photo&&<span className="tag">En images</span>}{type==='news'&&typeof i.views==='number'&&i.views>0&&<span className="note">{i.views} lecture{i.views>1?'s':''}</span>}{i.review_comment&&status==='changes'&&<span className="note">Commentaire : {i.review_comment}</span>}
 <span className="acts">
 {canEdit&&<button className="btn line" disabled={busyId===i.id} onClick={()=>{setOk('');setErr('');setEd(i)}}>Modifier</button>}
 {canSubmit&&<button className="btn" disabled={busyId===i.id} onClick={()=>action(i,'submit',undefined,role==='admin'?'Soumis à validation.':'Demande de publication envoyée.')}>{role==='admin'?'Soumettre':'Demander la publication'}</button>}
 {role==='admin'&&status!=='published'&&<button className="btn line" disabled={busyId===i.id} onClick={()=>action(i,'publish',undefined,'Publié. C’est en ligne.')}>Publier</button>}
 {role==='admin'&&status==='pending'&&<button className="btn line" disabled={busyId===i.id} onClick={()=>{setRc(rc?.id===i.id?null:{id:i.id,comment:''});}}>Demander des corrections</button>}
 {role==='admin'&&i.live_at&&<button className="btn line" disabled={busyId===i.id} onClick={()=>action(i,'unpublish',undefined,'Dépublié : retiré du site.')}>Dépublier</button>}
 {canDelete&&(delId===i.id?<><button className="btn line" disabled={busyId===i.id} onClick={()=>removeItem(i)}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDelId(null)}>Non</button></>:<button className="btn line" disabled={busyId===i.id} onClick={()=>setDelId(i.id)}>Supprimer</button>)}
 {own&&!readOnly&&<button className="btn line" onClick={()=>showHistory(i)}>Historique</button>}
 </span></div>
 {rc?.id===i.id&&<div className="form"><div className="f"><label htmlFor={'rc-'+i.id}>Commentaire à corriger (obligatoire)</label><textarea id={'rc-'+i.id} rows={3} value={rc.comment} onChange={e=>setRc({id:i.id,comment:e.target.value})}/>
 <div className="acts"><button className="btn" disabled={!rc.comment.trim()||busyId===i.id} onClick={async()=>{setBusyId(i.id);setErr('');setOk('');const r=await call(`/api/admin/items/${type}/${i.id}/request-changes`,'POST',{comment:rc.comment,rev:i.rev});if(!r.ok){fail(r)}else{setRc(null);setOk('Corrections demandées à l’auteur.');await load()}setBusyId(null)}}>Envoyer le commentaire</button><button className="btn line" onClick={()=>setRc(null)}>Annuler</button></div></div></div>}
 {hist?.id===i.id&&<div className="item-hist"><p className="label">Historique de « {nm(i)} »</p>{hist.rows===null?<p className="note">Chargement…</p>:!hist.rows.length?<p className="note">Aucun événement.</p>:<ul>{hist.rows.map(h=><li key={h.id}><strong>{HIST_LABEL[h.action]||h.action}</strong>{h.from_status||h.to_status?<> · {h.from_status||'—'} → {h.to_status||'—'}</>:null} · {h.user_name||h.user_email||'—'} · {fmtDate(h.created_at)}{h.comment&&<> · <em>« {h.comment} »</em></>}</li>)}</ul>}</div>}
 </div>)})}
{meta&&meta.pages>1&&<nav className="adm-pager" aria-label="Pagination des contenus"><button type="button" className="btn line" disabled={page<=1} onClick={()=>onPage?.(page-1)}>← Précédent</button><span className="note" role="status">Page {page} / {meta.pages} · {meta.total} contenu{meta.total>1?'s':''}</span><button type="button" className="btn line" disabled={page>=meta.pages} onClick={()=>onPage?.(page+1)}>Suivant →</button></nav>}
</>)}
