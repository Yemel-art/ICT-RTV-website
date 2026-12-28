import {useCallback,useEffect,useState} from 'react';import Cropper from './Cropper';import {mediaForm} from './thumb';import {ytId} from '../yt';
type Fd={k:string;l:string;i18n?:boolean;area?:boolean};type Media={id:number;path:string;thumb?:string|null;credit?:string}|null;
type Item={id:number;slug:string;published:boolean;date:string|null;updated_at?:string|null;media:Media;data:Record<string,any>};
type AuthorOpt={slug:string;name:string;role?:{fr?:string;en?:string}};
const ALT:Fd={k:'image_alt',l:'Texte alternatif de l’image (accessibilité, SEO)',i18n:true};
/* New uploads are images only (cleaned to WebP by the server); videos are YouTube links (video_url) on podcasts, shows and events. */
export const CFG:Record<string,{label:string;fields:Fd[];date?:string;dt?:boolean}>={
 news:{label:'Actualités',date:'Date de publication',fields:[{k:'title',l:'Titre',i18n:true},{k:'excerpt',l:'Extrait',i18n:true,area:true},{k:'body',l:'Texte complet',i18n:true,area:true},{k:'category',l:'Catégorie',i18n:true},ALT]},
 events:{label:'Événements',date:'Date et heure',dt:true,fields:[{k:'title',l:'Titre',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'location',l:'Lieu'},{k:'link',l:'Lien d’inscription ou d’information (facultatif)'},{k:'video_url',l:'Lien YouTube (facultatif)'},ALT]},
 podcasts:{label:'Podcasts',date:'Date de publication',fields:[{k:'title',l:'Titre',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'video_url',l:'Lien YouTube (facultatif)'},ALT]},
 team:{label:'Équipe',fields:[{k:'name',l:'Nom complet'},{k:'role',l:'Fonction',i18n:true},{k:'bio',l:'Biographie',i18n:true,area:true},{k:'link',l:'Lien (facultatif)'},ALT]},
 stats:{label:'Statistiques',fields:[{k:'label',l:'Libellé',i18n:true},{k:'value',l:'Valeur (nombre)'},{k:'suffix',l:'Suffixe (%, +, … facultatif)'},{k:'source',l:'Source du chiffre (obligatoire : nom, date)'}]},
 radio:{label:'Programmes',fields:[{k:'title',l:'Titre du programme',i18n:true},{k:'description',l:'Description',i18n:true,area:true},{k:'presenters',l:'Présentateurs (facultatif)'},{k:'schedule',l:'Horaire (facultatif, par exemple Samedi 15 h)',i18n:true},ALT]},
 shows:{label:'Émissions',fields:[{k:'name',l:'Nom de l’émission (comme sur l’accueil, pour relier la carte à sa page)'},{k:'description',l:'Description (paragraphes séparés par une ligne vide)',i18n:true,area:true},{k:'presenters',l:'Présentateurs (facultatif)'},{k:'schedule',l:'Horaire de diffusion (facultatif)',i18n:true},{k:'video_url',l:'Lien YouTube de la bande-annonce ou d’un épisode (facultatif)'},ALT]}};
const H={'X-Requested-With':'ict-admin'};
/* Where an item's picture shows on the site, and its shape there. News pictures: 16:9, 1200 × 675 px minimum. */
const WHERE:Record<string,[string,string]>={news:['Page Actualités (liste et article)','16/9'],events:['Page Événements','3/2'],podcasts:['Page Podcasts : vignette (image) ou lecteur (MP4)','16/9'],team:['Page Notre équipe : portrait','4/5'],shows:['Page Média, chapitre Émissions (liste, puis recadrée en 16:9 en haut de la page de l’émission)','3/2'],radio:['Page Média, chapitre Programmes','3/2'],stats:['Non affichée (les statistiques sont du texte)','3/2']};
const NEWS_MIN_W=1200,NEWS_MIN_H=675;
const ERR:Record<string,string>={sources:'Ajoutez au moins une source valide (nom ou titre ; URL facultative en https://…).',author:'Choisissez un auteur.',image:'Choisissez une image pour cette actualité.',image_size:'Image trop petite : 1200 × 675 px minimum, sans agrandir l’image.',image_ratio:'Image non conforme : recadrage 16:9 obligatoire pour une actualité.',youtube:'Lien YouTube non reconnu. Collez un lien youtube.com/watch?v=…, youtu.be/… ou youtube.com/shorts/… (ou l’identifiant à 11 caractères).',invalid:'Données invalides.'};
const isVid=(p:string)=>/\.mp4$/i.test(p);
const Pv=({m,ratio,tag}:{m:NonNullable<Media>;ratio:string;tag:string})=><figure className="slot-pv" style={{aspectRatio:ratio}}>{isVid(m.path)?<video src={m.path} controls preload="metadata"/>:<a href={m.path} target="_blank" rel="noreferrer"><img src={m.thumb||m.path} alt="Aperçu" decoding="async"/></a>}<figcaption className="slot-badge">{tag}</figcaption></figure>;
const call=async(u:string,m:string,b?:object)=>{const r=await fetch(u,{method:m,headers:b?{...H,'Content-Type':'application/json'}:H,body:b?JSON.stringify(b):undefined});if(!r.ok)throw new Error(String(r.status));return r.json()};
const emptySource=()=>({name:'',title:'',url:'',date:''});
function Form({type,item,onDone}:{type:string;item:Item|null;onDone:()=>void}){const c=CFG[type],ratio=WHERE[type]?.[1]||'3/2',isNews=type==='news',isNew=!item;
const [lang,setLang]=useState<'en'|'fr'>('fr'),[data,setData]=useState<Record<string,any>>(()=>({...(item?.data||{}),...(isNews&&!item?.data?.author?{author:'redaction-ictrtv'}:{})})),[pub,setPub]=useState(!!item?.published),[date,setDate]=useState(item?.date||''),
[media,setMedia]=useState<Media>(item?.media||null),[credit,setCredit]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[del,setDel]=useState(false),[crop,setCrop]=useState<File|null>(null);
const [authors,setAuthors]=useState<AuthorOpt[]>([{slug:'redaction-ictrtv',name:'Rédaction ICT.RTV'}]);
const [sources,setSources]=useState<{name:string;title:string;url:string;date:string}[]>(()=>{const s=Array.isArray(item?.data?.sources)?item!.data!.sources:[];return s.length?s.map((x:any)=>({name:String(x?.name||''),title:String(x?.title||''),url:String(x?.url||''),date:String(x?.date||'')})):[emptySource()]});
useEffect(()=>{if(!isNews)return;fetch('/api/admin/items/team',{headers:H}).then(r=>r.json()).then((list:any[])=>{const opts:AuthorOpt[]=list.map(x=>({slug:x.slug,name:String(x.data?.name||x.slug),role:x.data?.role}));if(!opts.some(o=>o.slug==='redaction-ictrtv'))opts.unshift({slug:'redaction-ictrtv',name:'Rédaction ICT.RTV'});setAuthors(opts)}).catch(()=>{})},[isNews]);
const get=(f:Fd)=>f.i18n?(data[f.k]?.[lang]||''):(data[f.k]||'');
const set=(f:Fd,v:string)=>setData(d=>({...d,[f.k]:f.i18n?{...d[f.k],[lang]:v}:v}));
const up=async(file:File)=>{setBusy(true);setErr('');const fd=await mediaForm(credit,file);
try{const r=await fetch('/api/admin/media',{method:'POST',headers:H,body:fd});if(!r.ok){let j:any={};try{j=await r.json()}catch{};throw new Error(j.message||(r.status===415?'Format refusé (JPEG, PNG ou WebP).':r.status===413?'Fichier trop volumineux.':'Téléversement impossible.'))}setMedia(await r.json())}
catch(x){setErr((x as Error).message||'Téléversement impossible.')}setBusy(false)};
const cleanSrc=()=>sources.map(s=>({name:s.name.trim(),title:s.title.trim(),url:s.url.trim(),date:s.date.trim()})).filter(s=>s.name||s.title||s.url||s.date);
const save=async()=>{setBusy(true);setErr('');
 const body:any={data, published:pub, date, mediaId:media?.id};
 if(isNews){const cs=cleanSrc();if(isNew&&!cs.some(s=>s.name||s.title)){setErr(ERR.sources);setBusy(false);return}
  if(cs.some(s=>(!s.name&&!s.title)|| (s.url&&!/^https?:\/\/\S+$/i.test(s.url)))){setErr(ERR.sources);setBusy(false);return}
  body.data={...data,sources:cs,author:String(data.author||'redaction-ictrtv')}}
 /* Optional YouTube link (podcasts, shows, events): validated here and again on the server. */
 if(c.fields.some(f=>f.k==='video_url')){const u=String(data.video_url||'').trim();if(u&&!ytId(u)){setErr(ERR.youtube);setBusy(false);return}body.data={...(body.data||data),video_url:u}}
 try{const url=item?`/api/admin/items/${type}/${item.id}`:'/api/admin/items/'+type;
  const r=await fetch(url,{method:item?'PUT':'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok){let j:any={};try{j=await r.json()}catch{};setErr(ERR[j.error]||j.message||'Enregistrement impossible.');setBusy(false);return}
  onDone()}catch{setErr('Enregistrement impossible.')}setBusy(false)};
const remove=async()=>{try{await call(`/api/admin/items/${type}/${item!.id}`,'DELETE');onDone()}catch{setErr('Suppression impossible.')}};
const srcRow=(i:number,k:'name'|'title'|'url'|'date',label:string,ph?:string)=><div className="f"><label htmlFor={`s-${k}-${i}`}>{label}</label><input id={`s-${k}-${i}`} value={sources[i][k]} placeholder={ph} onChange={e=>setSources(a=>a.map((s,j)=>j===i?{...s,[k]:e.target.value}:s))}/></div>;
return(<div className="form edit"><h2>{item?'Modifier':'Nouveau'} · {c.label}</h2>
<div className="tabs" role="group" aria-label="Langue modifiée">{(['fr','en'] as const).map(l=><button key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l==='fr'?'Français':'English'}</button>)}</div>
{c.fields.map(f=>(<div className="f" key={f.k}><label htmlFor={'f-'+f.k}>{f.l}{f.i18n?` (${lang.toUpperCase()})`:''}</label>
{f.area?<textarea id={'f-'+f.k} rows={f.k==='body'?10:4} value={get(f)} onChange={e=>set(f,e.target.value)}/>:<input id={'f-'+f.k} value={get(f)} onChange={e=>set(f,e.target.value)} placeholder={f.k==='video_url'?'https://www.youtube.com/watch?v=…':undefined} inputMode={f.k==='video_url'?'url':undefined} spellCheck={f.k==='video_url'?false:undefined}/>}
{f.k==='video_url'&&(<> <p className="note">Collez le lien de la vidéo publiée sur YouTube (youtube.com/watch?v=…, youtu.be/… ou youtube.com/shorts/…). Le lecteur ne se charge qu’au clic du visiteur, via youtube-nocookie.com (sans cookie publicitaire).</p>
 {String(get(f)).trim()&&!ytId(String(get(f)))&&<p className="err" role="alert">Lien YouTube non reconnu.</p>}</>)}</div>))}
{isNews&&<div className="f"><label htmlFor="a-author">Auteur</label>
 <select id="a-author" value={String(data.author||'redaction-ictrtv')} onChange={e=>setData(d=>({...d,author:e.target.value}))}>
  {authors.map(a=><option key={a.slug} value={a.slug}>{a.name}{a.role?.fr?` — ${a.role.fr}`:''}</option>)}
 </select>
 <p className="note">Les biographies viennent de « Équipe » ; « Rédaction ICT.RTV » sert aux articles collectifs.</p></div>}
{isNews&&<fieldset><legend>Sources (au moins une pour un nouvel article)</legend>
 {sources.map((_,i)=>(<div key={i} style={{borderTop:'1px solid var(--line)',paddingTop:'.7rem',marginTop:'.7rem'}}>
  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'.6rem'}}>
   {srcRow(i,'name','Nom de la source','ex. ICT.RTV, RFI, Campus…')}
   {srcRow(i,'title','Titre','Titre du reportage ou de l’article')}
   {srcRow(i,'url','URL (facultative)','https://…')}
   {srcRow(i,'date','Date (facultative)','ex. 27 décembre 2026')}
  </div>
  {sources.length>1&&<button type="button" className="btn line" onClick={()=>setSources(a=>a.filter((_,j)=>j!==i))}>Retirer cette source</button>}
 </div>))}
 <button type="button" className="btn line" onClick={()=>setSources(a=>[...a,emptySource()])}>+ Ajouter une source</button>
 <p className="note">« Reportage de terrain ICT.RTV » est accepté comme nom de source (URL facultative).</p></fieldset>}
{c.date&&<div className="f"><label htmlFor="dt">{c.date}</label><input id="dt" type={c.dt?'datetime-local':'date'} value={date} onChange={e=>setDate(e.target.value)}/></div>}
<fieldset><legend>Image (JPEG, PNG, WebP)</legend>
<p className="slot-where">Où elle apparaît : {WHERE[type]?.[0]||'sur la page de cet élément'}. Format affiché {ratio.replace('/',':')}.{isNews?' Minimum 1200 × 675 px, sans agrandir une image trop petite ; les anciennes images ne sont pas recadrées.':''} Une photo choisie s’ouvre d’abord dans un cadre de recadrage à ce format ; le serveur la convertit ensuite en WebP sans métadonnées. Les vidéos ne sont plus hébergées sur le site : publiez sur YouTube et collez le lien{c.fields.some(f=>f.k==='video_url')?' dans le champ « Lien YouTube »':''}.</p>
{item?.media&&isVid(item.media.path)&&<p className="note">Ancienne vidéo hébergée sur le site : elle reste lisible et n’est pas supprimée.</p>}
<div className="slot-media">{item?.media&&media?.id!==item.media.id&&<><div><p className="label">Actuellement{item.published?' sur le site':' (brouillon)'}</p><Pv m={item.media} ratio={ratio} tag={item.published?'En ligne':'Brouillon'}/></div><span className="slot-arrow" aria-hidden="true">→</span></>}
{media?<div><p className="label">{item?.media&&media.id===item.media.id?(item.published?'Actuellement sur le site':'Actuellement (brouillon)'):'Nouvelle · en ligne après « Enregistrer »'}</p><Pv m={media} ratio={ratio} tag={item?.media&&media.id===item.media.id?(item.published?'En ligne':'Brouillon'):'Pas encore enregistrée'}/>{media.credit&&<p className="note">Crédit : {media.credit}</p>}</div>
:<div><p className="label">{item?.media?'Retirée · effectif après « Enregistrer »':'Aucune image'}</p><figure className="slot-pv k-none" style={{aspectRatio:ratio}}><div className="slot-empty"><span className="label">Rien ici</span></div></figure></div>}</div>
<div className="f"><label htmlFor="cr">Crédit photo (saisir avant de choisir le fichier)</label><input id="cr" value={credit} onChange={e=>setCredit(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
<div className="acts"><label className="btn file">{media?'Remplacer…':'Choisir un fichier…'}<input type="file" aria-label="Choisir un fichier" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f){if(/^image\/(jpeg|png|webp)$/.test(f.type))setCrop(f);else setErr('Format refusé (JPEG, PNG ou WebP). Publiez sur YouTube et collez le lien.')}e.target.value=''}}/></label>
{media&&<button type="button" className="btn line" onClick={()=>setMedia(null)}>Retirer</button>}{item?.media&&media?.id!==item.media.id&&<button type="button" className="btn line" onClick={()=>setMedia(item.media)}>Revenir à l’actuelle</button>}</div></fieldset>
<label className="chk"><input type="checkbox" checked={pub} onChange={e=>setPub(e.target.checked)}/>Publié (visible sur le site)</label>
{err&&<p className="err" role="alert">{err}</p>}
<div className="acts"><button className="block btn" disabled={busy} onClick={save}>{busy?'Enregistrement…':'Enregistrer'}</button><button className="btn line" onClick={onDone}>Annuler</button>
{item&&(del?<><button className="btn line" onClick={remove}>Confirmer la suppression</button><button className="btn line" onClick={()=>setDel(false)}>Non</button></>:<button className="btn line" onClick={()=>setDel(true)}>Supprimer</button>)}</div>
{crop&&<Cropper file={crop} ratio={ratio} label={c.label} minW={isNews?NEWS_MIN_W:undefined} minH={isNews?NEWS_MIN_H:undefined} requireAspect={isNews} onCancel={()=>setCrop(null)} onDone={({file})=>{setCrop(null);up(file)}}/>}</div>)}
export function Items({type}:{type:string}){const c=CFG[type],[list,setList]=useState<Item[]>([]),[ed,setEd]=useState<Item|'new'|null>(null),[err,setErr]=useState('');
const load=useCallback(async()=>{try{const r=await fetch('/api/admin/items/'+type,{headers:H});if(!r.ok)throw 0;setList(await r.json());setErr('')}catch{setErr('Chargement impossible.')}},[type]);
useEffect(()=>{setEd(null);load()},[load]);
const nm=(i:Item)=>{const d=i.data,t=d.title||d.name||d.label;return typeof t==='string'?t:(t?.fr||t?.en||'(sans titre)')};
if(ed)return <Form type={type} item={ed==='new'?null:ed} onDone={()=>{setEd(null);load()}}/>;
return(<><button className="block btn" onClick={()=>setEd('new')}>+ Ajouter</button>{err&&<p className="err" role="alert">{err}</p>}{!list.length&&<p className="note">Rien pour le moment.</p>}
{list.map(i=>(<div className="row item-row" key={i.id}><span className="item-th">{i.media?(isVid(i.media.path)?<video src={i.media.path} muted preload="metadata"/>:<img src={i.media.thumb||i.media.path} alt="" loading="lazy" decoding="async"/>):<span className="label">—</span>}</span><strong>{nm(i)}</strong> <span className={'tag '+(i.published?'completed':'pending')}>{i.published?'Publié':'Brouillon'}</span> <button className="btn line" onClick={()=>setEd(i)}>Modifier</button></div>))}</>)}
