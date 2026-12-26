import {useCallback,useEffect,useState} from 'react';import Cropper from './Cropper';import {mediaForm} from './thumb';
type Fd={k:string;l:string;i18n?:boolean;area?:boolean};type Media={id:number;path:string;thumb?:string|null;credit?:string}|null;
type Item={id:number;slug:string;published:boolean;date:string|null;media:Media;data:Record<string,any>};
export const CFG:Record<string,{label:string;fields:Fd[];date?:string;dt?:boolean}>={
news:{label:'Actualités',date:'Date de publication',fields:[{k:'title',l:'Titre',i18n:true},{k:'excerpt',l:'Extrait',i18n:true,area:true},{k:'body',l:'Texte complet',i18n:true,area:true},{k:'category',l:'Catégorie',i18n:true}]},
events:{label:'Événements',date:'Date et heure',dt:true,fields:[{k:'title',l:'Titre',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'location',l:'Lieu'},{k:'link',l:'Lien d’inscription ou d’information (facultatif)'}]},
podcasts:{label:'Podcasts',date:'Date de publication',fields:[{k:'title',l:'Titre',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'video_url',l:'Lien YouTube (facultatif)'}]},
team:{label:'Équipe',fields:[{k:'name',l:'Nom complet'},{k:'role',l:'Fonction',i18n:true},{k:'bio',l:'Biographie',i18n:true,area:true},{k:'link',l:'Lien (facultatif)'}]},
stats:{label:'Statistiques',fields:[{k:'label',l:'Libellé',i18n:true},{k:'value',l:'Valeur (nombre)'},{k:'suffix',l:'Suffixe (%, +, … facultatif)'},{k:'source',l:'Source du chiffre (obligatoire : nom, date)'}]},
radio:{label:'Programmes',fields:[{k:'title',l:'Titre du programme',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'presenters',l:'Présentateurs (facultatif)'},{k:'schedule',l:'Horaire (facultatif, par exemple Samedi 15 h)',i18n:true}]},
shows:{label:'Émissions',fields:[{k:'name',l:'Nom de l’émission (comme sur l’accueil, pour relier la carte à sa page)'},{k:'description',l:'Description (paragraphes séparés par une ligne vide)',i18n:true,area:true},{k:'presenters',l:'Présentateurs (facultatif)'},{k:'schedule',l:'Horaire de diffusion (facultatif)',i18n:true},{k:'video_url',l:'Lien YouTube de la bande-annonce ou d’un épisode (facultatif)'}]}};
const H={'X-Requested-With':'ict-admin'};
/* Where an item's picture shows on the site, and its shape there. */
const WHERE:Record<string,[string,string]>={news:['Page Actualités (liste et article)','3/2'],events:['Page Événements','3/2'],podcasts:['Page Podcasts : vignette (image) ou lecteur (MP4)','16/9'],team:['Page Notre équipe : portrait','4/5'],shows:['Page Média, chapitre Émissions (liste, puis recadrée en 16:9 en haut de la page de l’émission)','3/2'],radio:['Page Média, chapitre Programmes','3/2'],stats:['Non affichée (les statistiques sont du texte)','3/2']};
const isVid=(p:string)=>/\.mp4$/i.test(p);
const Pv=({m,ratio,tag}:{m:NonNullable<Media>;ratio:string;tag:string})=><figure className="slot-pv" style={{aspectRatio:ratio}}>{isVid(m.path)?<video src={m.path} controls preload="metadata"/>:<a href={m.path} target="_blank" rel="noreferrer"><img src={m.thumb||m.path} alt="Aperçu" decoding="async"/></a>}<figcaption className="slot-badge">{tag}</figcaption></figure>;
const call=async(u:string,m:string,b?:object)=>{const r=await fetch(u,{method:m,headers:b?{...H,'Content-Type':'application/json'}:H,body:b?JSON.stringify(b):undefined});if(!r.ok)throw new Error(String(r.status));return r.json()};
function Form({type,item,onDone}:{type:string;item:Item|null;onDone:()=>void}){const c=CFG[type],ratio=WHERE[type]?.[1]||'3/2';
const [lang,setLang]=useState<'en'|'fr'>('fr'),[data,setData]=useState<Record<string,any>>(item?.data||{}),[pub,setPub]=useState(!!item?.published),[date,setDate]=useState(item?.date||''),
[media,setMedia]=useState<Media>(item?.media||null),[credit,setCredit]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[del,setDel]=useState(false),[crop,setCrop]=useState<File|null>(null);
const get=(f:Fd)=>f.i18n?(data[f.k]?.[lang]||''):(data[f.k]||'');
const set=(f:Fd,v:string)=>setData(d=>({...d,[f.k]:f.i18n?{...d[f.k],[lang]:v}:v}));
const up=async(file:File)=>{setBusy(true);setErr('');const fd=await mediaForm(credit,file);
try{const r=await fetch('/api/admin/media',{method:'POST',headers:H,body:fd});if(!r.ok)throw new Error(String(r.status));setMedia(await r.json())}
catch(x){const m=(x as Error).message;setErr(m==='415'?'Format refusé (JPEG, PNG, WebP ou MP4 uniquement).':m==='413'?'Fichier trop volumineux.':'Téléversement impossible.')}setBusy(false)};
const save=async()=>{setBusy(true);setErr('');const body={data,published:pub,date,mediaId:media?.id};
try{if(item)await call(`/api/admin/items/${type}/${item.id}`,'PUT',body);else await call('/api/admin/items/'+type,'POST',body);onDone()}catch{setErr('Enregistrement impossible.')}setBusy(false)};
const remove=async()=>{try{await call(`/api/admin/items/${type}/${item!.id}`,'DELETE');onDone()}catch{setErr('Suppression impossible.')}};
return(<div className="form edit"><h2>{item?'Modifier':'Nouveau'} · {c.label}</h2>
<div className="tabs" role="group" aria-label="Langue modifiée">{(['fr','en'] as const).map(l=><button key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l==='fr'?'Français':'English'}</button>)}</div>
{c.fields.map(f=>(<div className="f" key={f.k}><label htmlFor={'f-'+f.k}>{f.l}{f.i18n?` (${lang.toUpperCase()})`:''}</label>
{f.area?<textarea id={'f-'+f.k} rows={f.k==='body'?10:4} value={get(f)} onChange={e=>set(f,e.target.value)}/>:<input id={'f-'+f.k} value={get(f)} onChange={e=>set(f,e.target.value)}/>}</div>))}
{c.date&&<div className="f"><label htmlFor="dt">{c.date}</label><input id="dt" type={c.dt?'datetime-local':'date'} value={date} onChange={e=>setDate(e.target.value)}/></div>}
<fieldset><legend>Image (JPEG, PNG, WebP) ou vidéo (MP4)</legend>
<p className="slot-where">Où elle apparaît : {WHERE[type]?.[0]||'sur la page de cet élément'}. Format affiché {ratio.replace('/',':')}. Une photo choisie s’ouvre d’abord dans un cadre de recadrage à ce format ; une vidéo MP4 est envoyée telle quelle.</p>
<div className="slot-media">{item?.media&&media?.id!==item.media.id&&<><div><p className="label">Actuellement{item.published?' sur le site':' (brouillon)'}</p><Pv m={item.media} ratio={ratio} tag={item.published?'En ligne':'Brouillon'}/></div><span className="slot-arrow" aria-hidden="true">→</span></>}
{media?<div><p className="label">{item?.media&&media.id===item.media.id?(item.published?'Actuellement sur le site':'Actuellement (brouillon)'):'Nouvelle · en ligne après « Enregistrer »'}</p><Pv m={media} ratio={ratio} tag={item?.media&&media.id===item.media.id?(item.published?'En ligne':'Brouillon'):'Pas encore enregistrée'}/>{media.credit&&<p className="note">Crédit : {media.credit}</p>}</div>
:<div><p className="label">{item?.media?'Retirée · effectif après « Enregistrer »':'Aucune image'}</p><figure className="slot-pv k-none" style={{aspectRatio:ratio}}><div className="slot-empty"><span className="label">Rien ici</span></div></figure></div>}</div>
<div className="f"><label htmlFor="cr">Crédit photo (saisir avant de choisir le fichier)</label><input id="cr" value={credit} onChange={e=>setCredit(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
<div className="acts"><label className="btn file">{media?'Remplacer…':'Choisir un fichier…'}<input type="file" aria-label="Choisir un fichier" accept="image/jpeg,image/png,image/webp,video/mp4" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f){if(/^image\/(jpeg|png|webp)$/.test(f.type))setCrop(f);else up(f)}e.target.value=''}}/></label>
{media&&<button type="button" className="btn line" onClick={()=>setMedia(null)}>Retirer</button>}{item?.media&&media?.id!==item.media.id&&<button type="button" className="btn line" onClick={()=>setMedia(item.media)}>Revenir à l’actuelle</button>}</div></fieldset>
<label className="chk"><input type="checkbox" checked={pub} onChange={e=>setPub(e.target.checked)}/>Publié (visible sur le site)</label>
{err&&<p className="err" role="alert">{err}</p>}
<div className="acts"><button className="block btn" disabled={busy} onClick={save}>{busy?'Enregistrement…':'Enregistrer'}</button><button className="btn line" onClick={onDone}>Annuler</button>
{item&&(del?<><button className="btn line" onClick={remove}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDel(false)}>Non</button></>:<button className="btn line" onClick={()=>setDel(true)}>Supprimer</button>)}</div>
{crop&&<Cropper file={crop} ratio={ratio} label={c.label} onCancel={()=>setCrop(null)} onDone={({file})=>{setCrop(null);up(file)}}/>}</div>)}
export function Items({type}:{type:string}){const c=CFG[type],[list,setList]=useState<Item[]>([]),[ed,setEd]=useState<Item|'new'|null>(null),[err,setErr]=useState('');
const load=useCallback(async()=>{try{const r=await fetch('/api/admin/items/'+type,{headers:H});if(!r.ok)throw 0;setList(await r.json());setErr('')}catch{setErr('Chargement impossible.')}},[type]);
useEffect(()=>{setEd(null);load()},[load]);
const nm=(i:Item)=>{const d=i.data,t=d.title||d.name||d.label;return typeof t==='string'?t:(t?.fr||t?.en||'(sans titre)')};
if(ed)return <Form type={type} item={ed==='new'?null:ed} onDone={()=>{setEd(null);load()}}/>;
return(<><button className="block btn" onClick={()=>setEd('new')}>+ Ajouter</button>{err&&<p className="err" role="alert">{err}</p>}{!list.length&&<p className="note">Rien pour le moment.</p>}
{list.map(i=>(<div className="row item-row" key={i.id}><span className="item-th">{i.media?(isVid(i.media.path)?<video src={i.media.path} muted preload="metadata"/>:<img src={i.media.thumb||i.media.path} alt="" loading="lazy" decoding="async"/>):<span className="label">—</span>}</span><strong>{nm(i)}</strong> <span className={'tag '+(i.published?'completed':'pending')}>{i.published?'Publié':'Brouillon'}</span> <button className="btn line" onClick={()=>setEd(i)}>Modifier</button></div>))}</>)}
