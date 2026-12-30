/* Éditeur d'article dédié (lot 5, TipTap) : barre d'outils fixe (annuler/rétablir, Normal/Titre 2/Titre 3/Citation,
   gras/italique/souligné, effacer la mise en forme, listes, lien ajouter/modifier/retirer, image entre paragraphes
   avec légende/crédit/alt depuis la médiathèque ou par envoi, séparateur, alignement gauche/centré, correcteur
   orthographique natif). Pas de tableaux, barré ni justification. Panneau latéral repliable (statut, contrôle,
   rubrique/auteur/date, couverture, sources, SEO, historique), aperçu ordinateur/mobile avec le composant public
   ArticleBody, enregistrement automatique de la copie de travail uniquement, verrou optimiste rev, alerte avant de
   quitter, collage Word/web nettoyé, FR obligatoire / EN facultatif (traduction manuelle). */
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';import {createPortal} from 'react-dom';
import {useEditor,EditorContent} from '@tiptap/react';import StarterKit from '@tiptap/starter-kit';import TextAlign from '@tiptap/extension-text-align';import Placeholder from '@tiptap/extension-placeholder';import {Node} from '@tiptap/core';
import MediaPicker from './MediaPicker';import Cropper from './Cropper';import {uploadMedia,UploadBar,useObjectUrl} from './upload';import type {UploadProgress} from './upload';import ArticleBody from '../components/ArticleBody';import {articleBodyHtml,cleanPastedHtml,sanitizeNewsBodies,safeUrl} from '../lib/sanitize';import {ytId} from '../yt';
type Role='admin'|'intern';
type Media={id:number;path:string;thumb?:string|null;credit?:string}|null;
type Item={id:number;slug:string;published:boolean;date?:string|null;live?:boolean;live_at?:string|null;status?:string;rev?:number;created_by?:number|null;updated_at?:string|null;review_comment?:string|null;views?:number;data:Record<string,any>;media:Media};
type Source={name:string;title:string;url:string;date:string};
type Hist={id:number;action:string;from_status?:string|null;to_status?:string|null;comment?:string|null;created_at:string;user_name?:string;user_email?:string|null};
const H={'X-Requested-With':'ict-admin'};
const HIST_LABEL:Record<string,string>={created:'Créé',revised:'Modifié (révision)',submitted:'Soumis à validation',published:'Publié',changes_requested:'Corrections demandées',unpublished:'Dépublié',deleted:'Supprimé'};
const FigureImage=Node.create({
 name:'figureImage',group:'block',atom:true,selectable:true,draggable:true,
 addAttributes(){return {src:{default:''},alt:{default:''},caption:{default:''},credit:{default:''},mediaId:{default:''},align:{default:'align-left'}}},
 parseHTML(){return [{tag:'figure[data-media-id]',getAttrs:(el:any)=>({mediaId:String(el.getAttribute('data-media-id')||''),src:el.querySelector('img')?.getAttribute('src')||'',alt:el.querySelector('img')?.getAttribute('alt')||'',caption:el.querySelector('figcaption')?.textContent||'',credit:'',align:el.classList.contains('align-center')?'align-center':'align-left'})}]},
 renderHTML({HTMLAttributes}:any){const a=HTMLAttributes,cap=a.caption||a.credit?`${a.caption||''}${a.caption&&a.credit?' — ':''}${a.credit||''}`:'';const mid=/^\d+$/.test(String(a.mediaId||''))?{'data-media-id':String(a.mediaId)}:{};
  return ['figure',{...mid,class:a.align==='align-center'?'align-center':''},['img',{src:a.src,alt:a.alt||''}],...(cap?[['figcaption',cap]]:[])]}
});
const Btn=({onClick,active,disabled,label,children,title}:{onClick:()=>void;active?:boolean;disabled?:boolean;label:string;children:React.ReactNode;title?:string})=>
 <button type="button" className="ed-tb" aria-label={label} title={title||label} aria-pressed={active===undefined?undefined:!!active} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={onClick}>{children}</button>;
/* Alignement par classe (align-left / align-center), pas de style en ligne (assaini côté serveur). */
const AlignClass=TextAlign.extend({
 addGlobalAttributes(){return [{types:(this as any).options.types,attributes:{textAlign:{
  default:(this as any).options.defaultAlignment,
  parseHTML:(el:any)=>{const c=el.classList;const a=c.contains('align-center')?'center':c.contains('align-left')?'left':(el.style?.textAlign||'');return (this as any).options.alignments.includes(a)?a:(this as any).options.defaultAlignment},
  renderHTML:(a:any)=>{if(!a.textAlign||!(this as any).options.alignments.includes(a.textAlign))return {};return {class:a.textAlign==='center'?'align-center':'align-left'}},
 }}}]},
});
const emptySource=():Source=>({name:'',title:'',url:'',date:''});
const fmtTime=(d:Date)=>d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const fmtDT=(s?:string|null)=>{if(!s)return '—';try{return new Date(s).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}catch{return s}};
const plain=(v:any):string=>typeof v==='string'?v:String(v?.fr||v?.en||'').replace(/<[^>]*>/g,'').trim();

export default function Editor({item,role='admin',uid=null,onDone}:{item:Item|null;role?:Role;uid?:number|null;onDone:()=>void}){
 const isNew=!item,initLive=!!item?.live_at;
 const [data,setData]=useState<Record<string,any>>(()=>({...((item?.data)||{}),author:(item?.data?.author)||'redaction-ictrtv',title:item?.data?.title||{fr:'',en:''},excerpt:item?.data?.excerpt||{fr:'',en:''},body:item?.data?.body||{fr:'',en:''},category:item?.data?.category||{fr:'',en:''},image_alt:item?.data?.image_alt||{fr:'',en:''},featured:!!item?.data?.featured,photo:!!item?.data?.photo,tags:Array.isArray(item?.data?.tags)?item.data.tags:[],sources:Array.isArray(item?.data?.sources)&&item.data.sources.length?item.data.sources:[emptySource()]}));
 const [tagsInput,setTagsInput]=useState(()=>Array.isArray(item?.data?.tags)?item.data.tags.join(', '):'');
 const [lang,setLang]=useState<'fr'|'en'>('fr');const langRef=useRef<'fr'|'en'>('fr');langRef.current=lang;
 const [date,setDate]=useState(item?.date||''),[media,setMedia]=useState<Media>(item?.media||null),[credit,setCredit]=useState('');
 const [itemId,setItemId]=useState<number|null>(item?.id??null),[slug,setSlug]=useState(item?.slug||''),[rev,setRev]=useState<number>(item?.rev??0),[status,setStatus]=useState<string>(item?.status||(item?.live_at?'published':'draft')),[liveAt,setLiveAt]=useState<string|null>(item?.live_at||null);
 const idRef=useRef(itemId),revRef=useRef(rev);idRef.current=itemId;revRef.current=rev;
 const [authors,setAuthors]=useState<{slug:string;name:string;role?:any}[]>([{slug:'redaction-ictrtv',name:'Rédaction ICT.RTV'}]);
 const [dirty,setDirty]=useState(false),[saveState,setSaveState]=useState<'idle'|'saving'|'saved'|'error'|'conflict'>('idle'),[savedAt,setSavedAt]=useState<Date|null>(null),[err,setErr]=useState(''),[ok,setOk]=useState(''),[missing,setMissing]=useState<{code:string;label:string}[]>([]);
 const [panel,setPanel]=useState(true),[preview,setPreview]=useState<'desktop'|'mobile'|null>(null),[picker,setPicker]=useState<'cover'|'image'|null>(null);
 const [linkOpen,setLinkOpen]=useState(false),[linkUrl,setLinkUrl]=useState(''),[linkErr,setLinkErr]=useState('');
 const [imgOpen,setImgOpen]=useState(false),[imgForm,setImgForm]=useState({src:'',alt:'',caption:'',credit:'',mediaId:'',align:'align-left'}),[imgPick,setImgPick]=useState(false);
 const [spell,setSpell]=useState(true),[busy,setBusy]=useState(false),[rcOpen,setRcOpen]=useState(false),[rcComment,setRcComment]=useState(''),[hist,setHist]=useState<Hist[]>([]);
 const [conflict,setConflict]=useState(false);
 /* Envoi d'images avec aperçu immédiat + progression : couverture (recadrage 16:9) et image du corps (format libre). */
 const [coverCrop,setCoverCrop]=useState<File|null>(null),[coverFile,setCoverFile]=useState<File|null>(null),coverLocal=useObjectUrl(coverFile),[coverProg,setCoverProg]=useState<UploadProgress|null>(null),[coverBusy,setCoverBusy]=useState(false);
 const [imgCrop,setImgCrop]=useState<File|null>(null),[imgFile,setImgFile]=useState<File|null>(null),imgLocal=useObjectUrl(imgFile),[imgProg,setImgProg]=useState<UploadProgress|null>(null),[imgBusy,setImgBusy]=useState(false);
 useEffect(()=>{fetch('/api/admin/items/team',{headers:H}).then(r=>r.ok?r.json():[]).then((l:any[])=>{const o:{slug:string;name:string;role?:any}[]=l.map(x=>({slug:x.slug,name:String(x.data?.name||x.slug),role:x.data?.role}));if(!o.some(x=>x.slug==='redaction-ictrtv'))o.unshift({slug:'redaction-ictrtv',name:'Rédaction ICT.RTV'});setAuthors(o)}).catch(()=>{})},[]);
 const loadHist=useCallback(async()=>{if(!idRef.current)return;try{const r=await fetch(`/api/admin/items/news/${idRef.current}/history`,{headers:H});if(r.ok)setHist(await r.json())}catch{}},[]);
 useEffect(()=>{if(itemId)loadHist()},[itemId,loadHist]);
 const markDirty=()=>{setDirty(true);setSaveState(s=>s==='conflict'?s:'idle');setOk('')};
 const setField=(k:string,v:string)=>setData(d=>{const cur=d[k];return {...d,[k]:cur&&typeof cur==='object'&&!Array.isArray(cur)?{...cur,[lang]:v}:v}});
 const field=(k:string)=>String(data[k]?.[lang]??'');
 const setSrc=(i:number,k:keyof Source,v:string)=>setData(d=>({...d,sources:(d.sources||[]).map((s:Source,j:number)=>j===i?{...s,[k]:v}:s)}));
 const cleanSources=():(Source[])=>(data.sources||[]).map((s:Source)=>({name:String(s.name||'').trim(),title:String(s.title||'').trim(),url:String(s.url||'').trim(),date:String(s.date||'').trim()})).filter((s:Source)=>s.name||s.title||s.url||s.date);
 const buildData=()=>{const d=JSON.parse(JSON.stringify(data));d.sources=cleanSources();sanitizeNewsBodies(d);return d};
 const editor=useEditor({
  extensions:[
   StarterKit.configure({heading:{levels:[2,3]},code:false,codeBlock:false,strike:false,link:{openOnClick:false,autolink:true,linkOnPaste:true,HTMLAttributes:{rel:'noopener noreferrer'}}}),
   AlignClass.configure({types:['heading','paragraph'],alignments:['left','center']}),
   Placeholder.configure({placeholder:'Écrivez le texte de l’article…'}),
   FigureImage,
  ],
  content:articleBodyHtml(data,'fr'),
  editorProps:{attributes:{spellcheck:'true','aria-label':'Texte de l’article',role:'textbox','aria-multiline':'true'},transformPastedHTML:(html)=>cleanPastedHtml(html)},
  onUpdate:({editor})=>{const html=editor.getHTML();const l=langRef.current;setData(d=>({...d,body:{...d.body,[l]:html},body_format:{...(d.body_format||{}),[l]:'html'}}));markDirty()},
 });
 const switchLang=(l:'fr'|'en')=>{if(l===lang)return;setLang(l);langRef.current=l;setLinkOpen(false);if(editor)editor.commands.setContent(articleBodyHtml(data,l),{emitUpdate:false})};
 useEffect(()=>{if(!editor||saveState==='saved')return;/* keep editor content in sync only when switching lang handled above */},[editor]);
 useEffect(()=>{if(editor){try{editor.view.dom.setAttribute('spellcheck',spell?'true':'false')}catch{}}},[spell,editor]);
 /* Upload d'une image (couverture ou corps) via le pipeline serveur unique (sharp, WebP, sans EXIF). L'aperçu local
    s'affiche immédiatement ; la barre indique l'envoi puis le nettoyage/la conversion. */
 const startCoverUpload=async(file:File)=>{setErr('');setOk('');setCoverFile(file);setCoverProg({phase:'upload',percent:0});setCoverBusy(true);
  try{const md=await uploadMedia(file,credit,setCoverProg);setMedia({id:md.id,path:md.path,thumb:md.thumb,credit:md.credit||''});markDirty();if(md.duplicate)setOk('Image déjà présente : fichier existant réutilisé.');setCoverFile(null);setCoverProg(null)}
  catch(x){setErr((x as Error).message||'Téléversement impossible.');setCoverFile(null);setCoverProg(null)}setCoverBusy(false)};
 const startImgUpload=async(file:File)=>{setErr('');setOk('');setImgFile(file);setImgProg({phase:'upload',percent:0});setImgBusy(true);
  try{const md=await uploadMedia(file,imgForm.credit||credit,setImgProg);setImgForm(f=>({...f,src:md.path,credit:md.credit||f.credit,mediaId:String(md.id)}));if(md.duplicate)setOk('Image déjà présente : fichier existant réutilisé.');setImgFile(null);setImgProg(null)}
  catch(x){setErr((x as Error).message||'Téléversement impossible.');setImgFile(null);setImgProg(null)}setImgBusy(false)};
 const saveDraft=async(manual=true):Promise<{id:number;rev:number;status:string;slug:string}|null>=>{
  if(conflict||busy)return null;setBusy(true);setErr('');
  try{
   const d=buildData(),body:any={data:d,date,mediaId:media?.id??null};if(idRef.current)body.rev=revRef.current;
   const url=idRef.current?`/api/admin/items/news/${idRef.current}`:'/api/admin/items/news';
   const r=await fetch(url,{method:idRef.current?'PUT':'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify(body)});
   const j=await r.json().catch(()=>({}));
   if(!r.ok){if(r.status===409){setConflict(true);setSaveState('conflict');setErr('Ce contenu a été modifié ailleurs (conflit de version). Rechargez sans écraser : vos dernières modifications ne sont pas envoyées.')}else if(j.error==='missing'&&j.fields)setMissing(j.fields);else setErr(j.message||'Enregistrement impossible.');setSaveState('error');return null}
   if(!idRef.current){idRef.current=j.id;setItemId(j.id);setSlug(j.slug||'')}revRef.current=j.rev;setRev(j.rev);setStatus(j.status||status);if(j.slug&&!slug)setSlug(j.slug);
   setDirty(false);setSaveState('saved');setSavedAt(new Date());setMissing([]);if(idRef.current)loadHist();
   if(manual){setOk('');onDone()}
   return {id:j.id,rev:j.rev,status:j.status||status,slug:j.slug||slug};
  }catch{setErr('Enregistrement impossible. Réessayez.');setSaveState('error');return null}finally{setBusy(false)}
 };
 /* Enregistrement automatique débouncé (copie de travail uniquement, jamais de publication). */
 const saveRef=useRef(saveDraft);saveRef.current=saveDraft;
 useEffect(()=>{if(!dirty||conflict)return;if(isNew&&!idRef.current&&!String(data.title?.fr||'').trim())return;const t=setTimeout(async()=>{
  if(conflict)return;setSaveState('saving');const d=buildData();
  try{const body:any={data:d,date,mediaId:media?.id??null,autosave:true};if(idRef.current)body.rev=revRef.current;
   const r=await fetch(idRef.current?`/api/admin/items/news/${idRef.current}`:'/api/admin/items/news',{method:idRef.current?'PUT':'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));
   if(r.status===409){setConflict(true);setSaveState('conflict');setErr('Conflit de version : ce contenu a été modifié ailleurs. Rechargez la liste sans écraser.');return}
   if(!r.ok){if(j.error==='missing'&&j.fields)setMissing(j.fields);setErr(j.message||'Enregistrement automatique impossible.');setSaveState('error');return}
   if(!idRef.current){idRef.current=j.id;setItemId(j.id);setSlug(j.slug||'')}revRef.current=j.rev;setRev(j.rev);setStatus(j.status||status);if(j.slug&&!slug)setSlug(j.slug);
   setDirty(false);setSaveState('saved');setSavedAt(new Date());setMissing([]);if(idRef.current)loadHist();
  }catch{setSaveState('error');setErr('Enregistrement automatique impossible.')}
 },1500);return()=>clearTimeout(t)},[dirty,data,media,date,conflict]);
 /* Alerte avant de quitter s'il reste des modifications non enregistrées ou un envoi en cours. */
 useEffect(()=>{const h=(e:BeforeUnloadEvent)=>{if(dirty||saveState==='saving'||busy||coverBusy||imgBusy){e.preventDefault();e.returnValue=''}};addEventListener('beforeunload',h);return()=>removeEventListener('beforeunload',h)},[dirty,saveState,busy,coverBusy,imgBusy]);
 const leave=()=>{if((dirty||saveState==='saving')&&!window.confirm('Des modifications ne sont pas encore enregistrées. Quitter l’éditeur sans les enregistrer ?'))return;onDone()};
 const workflow=async(action:'submit'|'publish'|'unpublish'|'request-changes',body?:object)=>{
  if(dirty||!idRef.current){const s=await saveDraft(false);if(!s)return}
  if(!idRef.current)return;setBusy(true);setErr('');setOk('');setMissing([]);
  try{const r=await fetch(`/api/admin/items/news/${idRef.current}/${action}`,{method:'POST',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({...(body||{}),rev:revRef.current})});const j=await r.json().catch(()=>({}));
   if(!r.ok){if(r.status===422&&j.fields)setMissing(j.fields);if(r.status===409&&j.error==='conflict'){setConflict(true);setErr('Conflit de version : rechargez la liste.')}else setErr(j.message||(j.error==='missing'?'Champs manquants pour cette action.':'Action impossible.'));return}
   setOk('Action effectuée.');onDone();
  }catch{setErr('Action impossible. Réessayez.')}finally{setBusy(false)}
 };
 /* ---- Barre d'outils ---- */
 const openLink=()=>{setLinkErr('');setLinkUrl(String(editor?.getAttributes('link').href||''));setLinkOpen(true)};
 const applyLink=()=>{if(!editor)return;const href=safeUrl(linkUrl);if(!href){setLinkErr('Lien refusé : utilisez https://…, mailto:, tel: ou un chemin interne /…');return}editor.chain().focus().extendMarkRange('link').setLink({href}).run();setLinkOpen(false);markDirty()};
 const removeLink=()=>{editor?.chain().focus().extendMarkRange('link').unsetLink().run();setLinkOpen(false);markDirty()};
 const openImage=()=>{if(!editor)return;setImgFile(null);setImgProg(null);const a=editor.getAttributes('figureImage');if(editor.isActive('figureImage')&&a?.src)setImgForm({src:a.src,alt:a.alt||'',caption:a.caption||'',credit:a.credit||'',mediaId:a.mediaId||'',align:a.align||'align-left'});else setImgForm({src:'',alt:'',caption:'',credit:'',mediaId:'',align:'align-left'});setImgOpen(true)};
 const insertImage=()=>{if(!editor||!imgForm.src)return;const html=`<figure data-media-id="${imgForm.mediaId||''}"><img src="${imgForm.src}" alt="${imgForm.alt.replace(/"/g,'&quot;')}">${imgForm.caption||imgForm.credit?`<figcaption>${(imgForm.caption+(imgForm.caption&&imgForm.credit?' — ':'')+imgForm.credit).replace(/</g,'&lt;').replace(/>/g,'&gt;')}</figcaption>`:''}</figure>`;
  if(editor.isActive('figureImage')){editor.chain().focus().deleteSelection().insertContent(html).run()}else{editor.chain().focus().insertContent(html).run()}
  setImgOpen(false);markDirty()};
 const deleteImage=()=>{if(editor?.isActive('figureImage')){editor.chain().focus().deleteSelection().run();markDirty()}setImgOpen(false)};
 const pickImgFile=(f?:File)=>{if(!f)return;setErr('');setOk('');if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr('Format refusé (JPEG, PNG ou WebP). Publiez sur YouTube et collez le lien.');return}setImgCrop(f)};
 const pickCoverFile=(f?:File)=>{if(!f)return;setErr('');setOk('');if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr('Format refusé (JPEG, PNG ou WebP). Publiez sur YouTube et collez le lien.');return}setCoverCrop(f)};
 /* ---- Contrôles / listes ---- */
 const titleFr=plain(data.title?.fr),excerptFr=plain(data.excerpt?.fr),bodyFr=plain(data.body?.fr),catFr=plain(data.category?.fr),bodyEn=plain(data.body?.en);
 const srcOk=cleanSources().some(s=>(s.name||s.title)&&(!s.url||/^https?:\/\/\S+$/i.test(s.url)));
 const checks:[string,boolean][]=[['Titre (FR)',!!titleFr],['Extrait (FR)',!!excerptFr],['Texte complet (FR)',!!bodyFr],['Rubrique (FR)',!!catFr],['Auteur',!!data.author],['Couverture',!!media],['Au moins une source valide',srcOk]];
 const langLabel=lang==='fr'?'Français':'English';
 const urlPreview=slug?`/fr/actualites/${slug}`:'attribuée à la première publication';
 const seoTitle=field('seo_title')||field('title'),seoDesc=field('seo_description')||field('excerpt');
 const own=role==='admin'||(item?item.created_by===uid:!!itemId);
 const content=(<div className="ed form edit">
  <header className="ed-top">
   <div className="ed-top-l"><button type="button" className="btn line" onClick={leave}>← Retour</button><div><p className="label">Rédaction › Actualités</p><h1>{field('title')||(isNew?'Nouvel article':item?.slug||'Article')}</h1></div></div>
   <div className="ed-top-r"><span className={'tag '+(status==='published'&&!dirty?'completed':'pending')}>{liveAt&&status!=='published'?'Modification en cours · en ligne inchangée':status==='published'?'Publié':status==='pending'?'À valider':status==='changes'?'À corriger':'Brouillon'}</span>
    <span className="ed-save note" role="status" aria-live="polite">{saveState==='saving'?'Enregistrement…':saveState==='saved'?`Enregistré à ${savedAt?fmtTime(savedAt):''}`:saveState==='conflict'?'Conflit de version':saveState==='error'?'Échec de l’enregistrement':dirty?'Modifications non enregistrées':'À jour'}</span>
    <div className="ed-viewtog" role="group" aria-label="Aperçu"><button type="button" aria-pressed={preview==='desktop'} className={preview==='desktop'?'on':''} onClick={()=>setPreview('desktop')}>Ordinateur</button><button type="button" aria-pressed={preview==='mobile'} className={preview==='mobile'?'on':''} onClick={()=>setPreview('mobile')}>Mobile</button></div>
    <button type="button" className="btn line" onClick={()=>setPanel(p=>!p)} aria-pressed={panel}>{panel?'Masquer le panneau':'Afficher le panneau'}</button>
    <button type="button" className="btn line" disabled={busy||coverBusy||conflict} onClick={()=>saveDraft(true)}>Enregistrer</button>
    {!!itemId&&own&&['draft','changes'].includes(status)&&<button type="button" className="btn" disabled={busy||coverBusy||conflict} onClick={()=>workflow('submit')}>{role==='admin'?'Soumettre':'Demander la publication'}</button>}
    {!!itemId&&role==='admin'&&status!=='published'&&<button type="button" className="btn" disabled={busy||coverBusy||conflict} onClick={()=>workflow('publish')}>Publier</button>}
    {!!itemId&&role==='admin'&&status==='pending'&&<button type="button" className="btn line" disabled={busy} onClick={()=>setRcOpen(o=>!o)}>Demander des corrections</button>}
    {!!itemId&&role==='admin'&&liveAt&&<button type="button" className="btn line" disabled={busy} onClick={()=>workflow('unpublish')}>Dépublier</button>}
   </div>
  </header>
  {liveAt&&<p className="banner" role="status">Version en ligne inchangée : l’enregistrement crée une révision (copie de travail) qui ne remplace la version publique qu’après publication par l’administrateur principal.</p>}
  {status==='changes'&&item?.review_comment&&<p className="banner" role="alert"><strong>À corriger :</strong> {item.review_comment}</p>}
  {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}
  {missing.length>0&&<div className="banner" role="alert"><strong>Champs manquants :</strong> {missing.map(m=>m.label).join(', ')}.</div>}
  {rcOpen&&<div className="ed-rc"><div className="f"><label htmlFor="ed-rc">Commentaire à corriger (obligatoire)</label><textarea id="ed-rc" rows={2} value={rcComment} onChange={e=>setRcComment(e.target.value)}/></div><div className="acts"><button type="button" className="btn" disabled={!rcComment.trim()||busy} onClick={()=>workflow('request-changes',{comment:rcComment})}>Envoyer le commentaire</button><button type="button" className="btn line" onClick={()=>setRcOpen(false)}>Annuler</button></div></div>}
  <div className={'ed-body'+(panel?' with-panel':'')}>
   <div className="ed-main">
    <div className="ed-tbwrap" role="toolbar" aria-label="Mise en forme de l’article">
     <div className="ed-tbrow">
      <Btn label="Annuler" disabled={!editor?.can().undo()} onClick={()=>{editor?.chain().focus().undo().run();markDirty()}}>↶</Btn>
      <Btn label="Rétablir" disabled={!editor?.can().redo()} onClick={()=>{editor?.chain().focus().redo().run();markDirty()}}>↷</Btn>
      <span className="ed-sep" aria-hidden="true"/>
      <Btn label="Normal" active={editor?.isActive('paragraph')} onClick={()=>{editor?.chain().focus().setParagraph().run();markDirty()}}>Normal</Btn>
      <Btn label="Titre 2" active={editor?.isActive('heading',{level:2})} onClick={()=>{editor?.chain().focus().toggleHeading({level:2}).run();markDirty()}}>Titre 2</Btn>
      <Btn label="Titre 3" active={editor?.isActive('heading',{level:3})} onClick={()=>{editor?.chain().focus().toggleHeading({level:3}).run();markDirty()}}>Titre 3</Btn>
      <Btn label="Citation" active={editor?.isActive('blockquote')} onClick={()=>{editor?.chain().focus().toggleBlockquote().run();markDirty()}}>Citation</Btn>
      <span className="ed-sep" aria-hidden="true"/>
      <Btn label="Gras" active={editor?.isActive('bold')} onClick={()=>{editor?.chain().focus().toggleBold().run();markDirty()}}><strong>G</strong></Btn>
      <Btn label="Italique" active={editor?.isActive('italic')} onClick={()=>{editor?.chain().focus().toggleItalic().run();markDirty()}}><em>I</em></Btn>
      <Btn label="Souligné" active={editor?.isActive('underline')} onClick={()=>{editor?.chain().focus().toggleUnderline().run();markDirty()}}><u>S</u></Btn>
      <Btn label="Effacer la mise en forme" onClick={()=>{editor?.chain().focus().unsetAllMarks().clearNodes().run();markDirty()}}>Effacer</Btn>
      <span className="ed-sep" aria-hidden="true"/>
      <Btn label="Liste à puces" active={editor?.isActive('bulletList')} onClick={()=>{editor?.chain().focus().toggleBulletList().run();markDirty()}}>• Liste</Btn>
      <Btn label="Liste numérotée" active={editor?.isActive('orderedList')} onClick={()=>{editor?.chain().focus().toggleOrderedList().run();markDirty()}}>1. Liste</Btn>
      <Btn label="Insérer un lien" active={editor?.isActive('link')} onClick={openLink}>Lien</Btn>
      <Btn label="Insérer une image" active={editor?.isActive('figureImage')} onClick={openImage}>Image</Btn>
      <Btn label="Insérer un séparateur" onClick={()=>{editor?.chain().focus().setHorizontalRule().run();markDirty()}}>—</Btn>
      <Btn label="Aligner à gauche" active={editor?.isActive({textAlign:'left'})} onClick={()=>{editor?.chain().focus().setTextAlign('left').run();markDirty()}}>⇤</Btn>
      <Btn label="Centrer" active={editor?.isActive({textAlign:'center'})} onClick={()=>{editor?.chain().focus().setTextAlign('center').run();markDirty()}}>↔</Btn>
      <Btn label="Correcteur orthographique" active={spell} onClick={()=>setSpell(s=>!s)}>Orth.</Btn>
     </div>
     {linkOpen&&<div className="ed-inlinebar"><label htmlFor="ed-link" className="label">Lien</label><input id="ed-link" value={linkUrl} onChange={e=>setLinkUrl(e.target.value)} placeholder="https://… ou /fr/…"/><button type="button" className="btn" onClick={applyLink}>Appliquer</button><button type="button" className="btn line" onClick={removeLink}>Retirer le lien</button><button type="button" className="btn line" onClick={()=>setLinkOpen(false)}>Annuler</button>{linkErr&&<p className="err" role="alert">{linkErr}</p>}</div>}
    </div>
    <div className="ed-fields ed-fields-top">
     <div className="tabs" role="group" aria-label="Langue éditée"><button type="button" aria-pressed={lang==='fr'} className={lang==='fr'?'on':''} onClick={()=>switchLang('fr')}>Français (obligatoire)</button><button type="button" aria-pressed={lang==='en'} className={lang==='en'?'on':''} onClick={()=>switchLang('en')}>English (facultatif)</button></div>
     {lang==='en'&&!bodyEn&&<p className="note">La version anglaise est facultative ; elle n’est publiée que si elle est complète (titre et texte en anglais). Aucune traduction automatique : saisie manuelle.</p>}
     <div className="f"><label htmlFor="f-title">Titre ({lang.toUpperCase()})</label><input id="f-title" value={field('title')} className="ed-title" placeholder="Titre de l’article" onChange={e=>{setField('title',e.target.value);markDirty()}}/></div>
     <div className="f"><label htmlFor="f-excerpt">Extrait ({lang.toUpperCase()})</label><textarea id="f-excerpt" rows={2} value={field('excerpt')} placeholder="Chapeau / résumé affiché dans la liste" onChange={e=>{setField('excerpt',e.target.value);markDirty()}}/></div>
    </div>
    <div className="ed-canvas"><div className="ed-content"><EditorContent editor={editor}/></div></div>
   </div>
   {panel&&<aside className="ed-panel" aria-label="Panneau de l’article">
    <section><h2>Statut et contrôle</h2><p className="note">{status==='published'&&!liveAt?'Brouillon':status==='pending'?'En attente de validation':status==='changes'?'À corriger':status==='published'?'Publié':'Brouillon'}{liveAt&&status!=='published'?' · révision en cours (version en ligne inchangée)':''}</p>
     <ul className="ed-checks">{checks.map(([l,ok])=><li key={l} className={ok?'ok':'todo'}><span aria-hidden="true">{ok?'✓':'○'}</span>{l}</li>)}</ul>
     <p className="note">Le français est obligatoire ; l’anglais est facultatif. Les champs sont vérifiés par le serveur avant soumission et publication.</p></section>
    <section><h2>Rubrique, auteur, date</h2>
     <div className="f"><label htmlFor="f-category">Rubrique ({lang.toUpperCase()})</label><input id="f-category" value={field('category')} onChange={e=>{setField('category',e.target.value);markDirty()}} placeholder="ex. Campus"/></div>
     <div className="f"><label htmlFor="a-author">Auteur</label><select id="a-author" value={String(data.author||'redaction-ictrtv')} onChange={e=>{setData(d=>({...d,author:e.target.value}));markDirty()}}>{authors.map(a=><option key={a.slug} value={a.slug}>{a.name}</option>)}</select></div>
     <div className="f"><label htmlFor="dt">Date de publication</label><input id="dt" type="date" value={date} onChange={e=>{setDate(e.target.value);markDirty()}}/></div>
     <div className="f"><label htmlFor="f-alt">Texte alternatif de la couverture ({lang.toUpperCase()})</label><input id="f-alt" value={field('image_alt')} onChange={e=>{setField('image_alt',e.target.value);markDirty()}}/></div>
    </section>
    <section><h2>Mise en page</h2>
     <label className="chkbox"><input type="checkbox" checked={!!data.featured} onChange={e=>{setData(d=>({...d,featured:e.target.checked}));markDirty()}}/><span>À la une<small>Article principal en tête de la page Actualités.</small></span></label>
     <label className="chkbox"><input type="checkbox" checked={!!data.photo} onChange={e=>{setData(d=>({...d,photo:e.target.checked}));markDirty()}}/><span>En images<small>Affiché dans le bandeau « En images » (format portrait).</small></span></label>
     <div className="f"><label htmlFor="f-tags">Mots-clés (séparés par des virgules)</label><input id="f-tags" value={tagsInput} onChange={e=>{const v=e.target.value;setTagsInput(v);setData(d=>({...d,tags:v.split(',').map(x=>x.trim()).filter(Boolean)}));markDirty()}} placeholder="Campus, Douala, Événement"/></div>
     <p className="note">12 mots-clés maximum, 40 caractères chacun. Ils s’affichent sous l’article et dans les données structurées.</p>
     {typeof item?.views==='number'&&<p className="note">Lectures comptées : <strong>{item.views}</strong></p>}
    </section>
    <section><h2>Couverture</h2>
     {(coverLocal||media)?<figure className="ed-cover"><img src={coverLocal||media?.thumb||media?.path} alt={field('image_alt')||'Couverture'}/></figure>:<p className="note">Aucune image de couverture.</p>}
     {coverProg&&<UploadBar progress={coverProg} label="Envoi de la couverture"/>}
     {coverLocal?<p className="note">Aperçu immédiat de la nouvelle couverture — envoi et nettoyage en cours. Vous pouvez continuer à écrire pendant ce temps.</p>:media&&<p className="note">Crédit : {media.credit||'-'} · 16:9 obligatoire, 1200 × 675 px minimum.</p>}
     <div className="acts"><button type="button" className="btn line" disabled={coverBusy} onClick={()=>setPicker('cover')}>{media?'Remplacer la couverture':'Choisir une photo'}</button>
      <label className={'btn file'+(coverBusy?' is-busy':'')}>Envoyer une image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={coverBusy} onChange={e=>{pickCoverFile(e.target.files?.[0]);e.target.value=''}}/></label>
      {media&&!coverBusy&&<button type="button" className="btn line" onClick={()=>{setMedia(null);markDirty()}}>Retirer</button>}</div>
     <div className="f"><label htmlFor="cr-cover">Crédit de la prochaine image envoyée</label><input id="cr-cover" value={credit} onChange={e=>setCredit(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
    </section>
    <section><h2>Sources</h2>
     {(data.sources||[]).map((s:Source,i:number)=><div key={i} className="ed-src"><div className="f"><label htmlFor={`s-name-${i}`}>Nom de la source</label><input id={`s-name-${i}`} value={s.name} onChange={e=>{setSrc(i,'name',e.target.value);markDirty()}}/></div><div className="f"><label htmlFor={`s-title-${i}`}>Titre</label><input id={`s-title-${i}`} value={s.title} onChange={e=>{setSrc(i,'title',e.target.value);markDirty()}}/></div><div className="f"><label htmlFor={`s-url-${i}`}>URL (facultative)</label><input id={`s-url-${i}`} value={s.url} onChange={e=>{setSrc(i,'url',e.target.value);markDirty()}} placeholder="https://…"/></div>{(data.sources||[]).length>1&&<button type="button" className="linkbtn" onClick={()=>{setData(d=>({...d,sources:d.sources.filter((_:any,j:number)=>j!==i)}));markDirty()}}>Retirer cette source</button>}</div>)}
     <button type="button" className="btn line" onClick={()=>{setData(d=>({...d,sources:[...(d.sources||[]),emptySource()]}));markDirty()}}>+ Ajouter une source</button>
     <p className="note">« Reportage de terrain ICT.RTV » est accepté comme nom de source (URL facultative).</p>
    </section>
    <section><h2>SEO ({lang.toUpperCase()})</h2>
     <div className="f"><label htmlFor="f-seo-title">Titre SEO ({seoTitle.length}/60)</label><input id="f-seo-title" value={field('seo_title')} maxLength={120} onChange={e=>{setField('seo_title',e.target.value);markDirty()}} placeholder={field('title')||'Titre affiché dans Google'}/></div>
     <div className="f"><label htmlFor="f-seo-desc">Description SEO ({seoDesc.length}/160)</label><textarea id="f-seo-desc" rows={3} value={field('seo_description')} maxLength={200} onChange={e=>{setField('seo_description',e.target.value);markDirty()}} placeholder={field('excerpt')||'Résumé affiché dans les résultats'}/></div>
     <div className="ed-serp" aria-label="Aperçu résultat de recherche"><span className="note">ICT.RTV · {urlPreview}</span><strong>{(seoTitle||field('title')||field('title')||'Titre de l’article').slice(0,60)}</strong><p>{seoDesc.slice(0,160)||'Description de l’article…'}</p></div>
     <p className="note">Adresse publique : <span className="mono">{urlPreview}</span>{slug?' (verrouillée dès la première publication)':''}</p>
    </section>
    <section><h2>Historique</h2>{!hist.length?<p className="note">Aucun événement.</p>:<ul className="ed-hist">{hist.slice(0,10).map(h=><li key={h.id}><strong>{HIST_LABEL[h.action]||h.action}</strong> · {h.user_name||h.user_email||'—'} · {fmtDT(h.created_at)}{h.comment&&<> · <em>« {h.comment} »</em></>}</li>)}</ul>}</section>
   </aside>}
  </div>
  {imgOpen&&<div className="search-ov" onMouseDown={e=>{if(e.target===e.currentTarget)setImgOpen(false)}}><div className="ed-imgbox" role="dialog" aria-modal="true" aria-label="Image dans l’article">
   <header><h2>{editor?.isActive('figureImage')?'Modifier l’image':'Insérer une image'}</h2><button type="button" className="btn line" onClick={()=>setImgOpen(false)}>Fermer</button></header>
   {(imgLocal||imgForm.src)?<figure className="ed-imgprev"><img src={imgLocal||imgForm.src} alt={imgForm.alt}/></figure>:<p className="note">Choisissez une image de la médiathèque ou envoyez-en une nouvelle depuis l’ordinateur : le cadre de recadrage s’ouvre (format libre, rotation et miroir), l’aperçu s’affiche tout de suite puis le serveur la nettoie en WebP sans EXIF ni GPS.</p>}
   {imgProg&&<UploadBar progress={imgProg} label="Envoi de l’image"/>}
   <div className="acts"><button type="button" className="btn line" disabled={imgBusy} onClick={()=>setImgPick(true)}>Choisir dans la médiathèque</button><label className={'btn file'+(imgBusy?' is-busy':'')}>Envoyer une image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={imgBusy} onChange={e=>{pickImgFile(e.target.files?.[0]);e.target.value=''}}/></label></div>
   <div className="f"><label htmlFor="img-alt">Texte alternatif</label><input id="img-alt" value={imgForm.alt} maxLength={300} onChange={e=>setImgForm({...imgForm,alt:e.target.value})}/></div>
   <div className="f"><label htmlFor="img-caption">Légende</label><input id="img-caption" value={imgForm.caption} onChange={e=>setImgForm({...imgForm,caption:e.target.value})}/></div>
   <div className="f"><label htmlFor="img-credit">Crédit</label><input id="img-credit" value={imgForm.credit} onChange={e=>setImgForm({...imgForm,credit:e.target.value})}/></div>
   <div className="f"><label htmlFor="img-align">Alignement</label><select id="img-align" value={imgForm.align} onChange={e=>setImgForm({...imgForm,align:e.target.value})}><option value="align-left">Gauche</option><option value="align-center">Centré</option></select></div>
   <div className="acts"><button type="button" className="btn" disabled={!imgForm.src||imgBusy} onClick={insertImage}>{imgBusy?'Envoi en cours…':(editor?.isActive('figureImage')?'Enregistrer l’image':'Insérer l’image')}</button>{editor?.isActive('figureImage')&&<button type="button" className="btn line" onClick={deleteImage}>Supprimer l’image</button>}<button type="button" className="btn line" onClick={()=>setImgOpen(false)}>Annuler</button></div>
  </div></div>}
  {preview&&<div className="ed-preview-ov" onMouseDown={e=>{if(e.target===e.currentTarget)setPreview(null)}}><div className="ed-preview" role="dialog" aria-modal="true" aria-label={'Aperçu '+(preview==='mobile'?'mobile':'ordinateur')}>
   <header><strong>Aperçu {preview==='mobile'?'mobile (390 px)':'ordinateur'}</strong><span className="tabs ed-viewtog"><button type="button" aria-pressed={preview==='desktop'} className={preview==='desktop'?'on':''} onClick={()=>setPreview('desktop')}>Ordinateur</button><button type="button" aria-pressed={preview==='mobile'} className={preview==='mobile'?'on':''} onClick={()=>setPreview('mobile')}>Mobile</button></span><button type="button" className="btn line" onClick={()=>setPreview(null)}>Fermer</button></header>
   <div className={'ed-preview-frame '+(preview==='mobile'?'mobile':'desktop')}><article className="page article ed-art"><p className="label">{plain(data.category?.[lang])||'Rubrique'} · {date||'Date à préciser'}</p><h1>{field('title')||'Titre de l’article'}</h1>{field('excerpt')&&<p className="lead art-lead">{field('excerpt')}</p>}{media&&<figure><img src={media.path} alt={field('image_alt')||''}/>{media.credit&&<figcaption className="label">Photo : {media.credit}</figcaption>}</figure>}<ArticleBody data={data} lang={lang}/></article></div>
  </div></div>}
  <MediaPicker open={picker==='cover'} onClose={()=>setPicker(null)} title="Choisir la couverture dans la médiathèque" onPick={m=>{setMedia({id:m.id,path:m.path,thumb:m.thumb,credit:m.credit});markDirty()}}/>
  <MediaPicker open={imgPick} onClose={()=>setImgPick(false)} title="Choisir une image pour l’article" onPick={m=>{setImgFile(null);setImgForm(f=>({...f,src:m.path,alt:f.alt||m.altFr||'',credit:f.credit||m.credit||'',mediaId:String(m.id)}));setImgPick(false)}}/>
  {coverCrop&&<Cropper file={coverCrop} ratio="16/9" label="Couverture de l’article" minW={1200} minH={675} requireAspect onCancel={()=>setCoverCrop(null)} onDone={({file})=>{setCoverCrop(null);startCoverUpload(file)}}/>}
  {imgCrop&&<Cropper file={imgCrop} ratio="source" allowFormats label="Image de l’article" onCancel={()=>setImgCrop(null)} onDone={({file})=>{setImgCrop(null);startImgUpload(file)}}/>}
 </div>);
 /* Éditeur dédié : plein écran au-dessus de l'administration (masque la liste et ses filtres pendant l'édition). */
 return createPortal(<div className="ed-overlay">{content}</div>,document.body);
}
