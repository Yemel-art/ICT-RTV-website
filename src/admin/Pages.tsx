/* Pages du site (lot 1): the 15 public pages + « Menu du site », each with the state of its texts and photos.
   Detail: public URLs FR/EN, preview link, text groups (open the existing forms), photos (existing slots; choosing a
   photo from the media library directly in this page arrives with lot 2) and related contents. */
import {useCallback,useEffect,useState} from 'react';import Slots,{slotRatio} from './Slots';import MediaPicker from './MediaPicker';
type SlotM={id:number;path:string;thumb:string|null;credit:string};
type SlotRow={id:string;label:string;page?:string;media:SlotM|null};
type Group={label:string;tab:string;state:string;detail:string};
type PageRow={key:string;label:string;fr:string;en:string;urlFr:string;urlEn:string;slotsTotal:number;slotsFilled:number;slots:SlotRow[];sharedSlots:SlotRow[];texts:{groups:Group[];missing:number;partial:number;ok:number};related:{label:string;tab:string;count:string}[]};
type Data={pages:PageRow[];totalSlots:number;filledSlots:number};
const H={'X-Requested-With':'ict-admin'};
const BADGE:Record<string,string>={ok:'Complet',partial:'À compléter',todo:'À faire'};
export default function Pages({onTab,target}:{onTab:(t:string,opts?:{slotId?:string})=>void;target?:{key:string;stamp:number}|null}){
 const [data,setData]=useState<Data|null>(null),[err,setErr]=useState(''),[ok,setOk]=useState(''),[sel,setSel]=useState<string|null>(null),[view,setView]=useState<'list'|'detail'|'slots'>('list');
 const [pickSlot,setPickSlot]=useState<SlotRow|null>(null),[assignBusy,setAssignBusy]=useState(false);
 const load=useCallback(async()=>{try{const r=await fetch('/api/admin/pages',{headers:H});if(r.status===403)throw new Error('forbidden');if(!r.ok)throw new Error();setData(await r.json());setErr('')}catch(x){setErr((x as Error).message==='forbidden'?'Accès réservé à l’administrateur principal.':'Chargement des pages impossible.')}},[]);
 useEffect(()=>{load()},[load]);
 useEffect(()=>{if(target){setSel(target.key);setView('detail');setOk('')}},[target?.stamp]);
 const assignSlot=async(m:{id:number;uploaded?:boolean})=>{if(!pickSlot)return;setAssignBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/slots/'+encodeURIComponent(pickSlot.id),{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({mediaId:m.id})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'Association impossible.');setOk(m.uploaded?'Photo envoyée depuis l’ordinateur, recadrée et associée.':'Photo choisie depuis la médiathèque (fichier réutilisé, aucun nouvel envoi).');setPickSlot(null);await load()}catch(x){setErr((x as Error).message)}setAssignBusy(false)};
 if(err)return <p className="err" role="alert">{err}</p>;
 if(!data)return <p role="status">Chargement…</p>;
 if(view==='slots')return(<div className="pages-adm"><p><button type="button" className="btn line" onClick={()=>setView('list')}>← Retour aux pages</button></p><Slots/></div>);
 const page=sel?data.pages.find(p=>p.key===sel)||null:null;
 if(view==='detail'&&page){
  return(<div className="pages-adm">
   <p><button type="button" className="btn line" onClick={()=>{setView('list');setSel(null)}}>← Toutes les pages</button></p>
   <header className="page-head"><div><p className="label">Pages du site · {page.fr}</p><h1>{page.label}</h1><p className="note">URL publiques : <a href={page.urlFr} target="_blank" rel="noreferrer">{page.urlFr} ↗</a> · <a href={page.urlEn} target="_blank" rel="noreferrer">{page.urlEn} ↗</a></p></div>
    <div className="acts"><a className="btn line" href={page.urlFr} target="_blank" rel="noreferrer">Aperçu FR ↗</a><a className="btn line" href={page.urlEn} target="_blank" rel="noreferrer">Aperçu EN ↗</a></div></header>
   <section className="pages-sec"><h2>Textes de la page</h2>
    {!page.texts.groups.length&&<p className="note">Aucun texte éditable dans l’administration pour cette page.</p>}
    <div className="pages-groups">{page.texts.groups.map(g=><article key={g.label} className="pages-group"><div><h3>{g.label}</h3><p className="note">{g.detail}</p></div><span className={'tag '+(g.state==='ok'?'completed':'pending')}>{BADGE[g.state]||g.state}</span>{g.tab&&<button type="button" className="btn line" onClick={()=>onTab(g.tab)}>Ouvrir</button>}</article>)}</div>
   </section>
   {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}
   <section className="pages-sec"><h2>Photos de la page <span className="note">({page.slotsFilled} / {page.slotsTotal} emplacements avec une photo)</span></h2>
    {!page.slots.length&&!page.sharedSlots.length&&<p className="note">Cette page n’utilise aucun emplacement photo géré dans l’administration.</p>}
    <div className="pages-slots">{page.slots.map(s=><article key={s.id} className="pages-slot"><div className="pages-slot-th">{s.media?<img src={s.media.thumb||s.media.path} alt="" loading="lazy"/>:<span className="label">Sans photo</span>}</div><div><strong>{s.label}</strong><p className="note">{s.media?(s.media.credit?`Crédit : ${s.media.credit}`:'Photo en ligne'):'Emplacement vide'}</p><button type="button" className="btn line" onClick={()=>setPickSlot(s)}>{s.media?'Remplacer la photo':'Choisir une photo'}</button></div></article>)}</div>
    {!!page.sharedSlots.length&&<><h3 className="pages-shared">Photo partagée avec l’Accueil</h3><div className="pages-slots">{page.sharedSlots.map(s=><article key={s.id} className="pages-slot"><div className="pages-slot-th">{s.media?<img src={s.media.thumb||s.media.path} alt="" loading="lazy"/>:<span className="label">Sans photo</span>}</div><div><strong>{s.label}</strong><p className="note">La même photo sert sur l’Accueil et sur cette page ; la remplacer depuis Photos et vidéos du site la change aux deux endroits.</p><button type="button" className="btn line" onClick={()=>setPickSlot(s)}>{s.media?'Remplacer la photo':'Choisir une photo'}</button></div></article>)}</div></>}
    <p className="note">« Choisir une photo » ouvre la médiathèque sans quitter cette page : réutilisez un fichier existant ou envoyez directement une photo de votre ordinateur (recadrage au format de l’emplacement, barre de progression, aperçu immédiat). Pour les réglages avancés (archive vidéo), utilisez « Photos et vidéos du site ».</p>
   </section>
   {!!page.related.length&&<section className="pages-sec"><h2>Contenus liés</h2><ul className="pages-related">{page.related.map(r=><li key={r.label}><span><strong>{r.label}</strong> · <span className="note">{r.count}</span></span>{r.tab&&<button type="button" className="btn line" onClick={()=>onTab(r.tab)}>Ouvrir</button>}</li>)}</ul></section>}
   <MediaPicker open={!!pickSlot} onClose={()=>setPickSlot(null)} onPick={m=>assignSlot(m)} title={pickSlot?'Choisir une photo · '+pickSlot.label:'Choisir une photo'} uploadRatio={pickSlot?slotRatio(pickSlot.id):'3/2'} uploadLabel={pickSlot?.label}/>
  </div>)}
 return(<div className="pages-adm">
  <header className="page-head"><div><p className="label">Site public</p><h1>Pages du site</h1><p className="note">Les 15 pages publiques et le menu du site : état des textes et des photos. {data.filledSlots} / {data.totalSlots} emplacements photo remplis au total.</p></div><button type="button" className="btn line" onClick={()=>setView('slots')}>Photos et vidéos du site</button></header>
  {err&&<p className="err" role="alert">{err}</p>}
  <div className="pages-list">{data.pages.map(p=>{const todo=p.texts.missing+p.texts.partial,noPhoto=p.slotsTotal-p.slotsFilled;return(<article key={p.key} className="pages-row">
   <div><h2><button type="button" className="linkbtn" onClick={()=>{setSel(p.key);setView('detail')}}>{p.label}</button></h2><p className="note">{p.urlFr} · {p.urlEn}</p></div>
   <dl className="pages-state"><div><dt className="label">Textes</dt><dd>{!p.texts.groups.length?'—':todo?`${p.texts.ok}/${p.texts.groups.length} complets`:'Tous complets'}</dd></div><div><dt className="label">Photos</dt><dd>{p.slotsTotal?`${p.slotsFilled} / ${p.slotsTotal}`:'Aucune'}</dd></div></dl>
   <div className="acts"><span className={'tag '+(todo?'pending':'completed')}>{!p.texts.groups.length?'Sans texte':todo?'À compléter':'Complet'}</span><span className={'tag '+(noPhoto>0?'pending':'completed')}>{p.slotsTotal?(noPhoto>0?`${noPhoto} photo${noPhoto>1?'s':''} manquante${noPhoto>1?'s':''}`:'Photos complètes'):'Sans photo'}</span><button type="button" className="btn" onClick={()=>{setSel(p.key);setView('detail')}}>Ouvrir la page</button></div>
  </article>)})}</div>
 </div>)}
