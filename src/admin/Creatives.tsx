import {useEffect,useMemo,useState} from 'react';
import {textDefaults,type ProdOverrides} from '../data/prodContent';
import {P_SERVICES,P_EVENT_OPTIONS,P_PACKS,P_CM_LEVELS,P_WORK_CATS,P_WHY} from '../data/production';
/* « Créatifs »: every visible text of the Créatifs page (FR / EN), edited without touching the code.
   Defaults come from src/data/production.ts; only changed texts are saved (settings.production_content) through
   /api/admin/production-content. Photos stay in « Photos et vidéos du site », event prices in « Tarifs ». */
type Lang='en'|'fr';
type Field={key:string;label:string;area?:boolean};
type Group={id:string;title:string;fields:Field[]};
const H={'X-Requested-With':'ict-admin','Content-Type':'application/json'};
const f=(key:string,label:string,area=false):Field=>({key,label,area});
function buildGroups():Group[]{
 const g:Group[]=[];
 g.push({id:'hero',title:'Accueil (haut de page)',fields:[
  f('ui.heroKicker','Surtitre (à côté de « 01 — ICT.RTV »)'),f('ui.heroTitle','Titre principal'),
  f('ui.heroTag','Accroche'),f('ui.heroLead','Texte de présentation',true),
  f('ui.exploreServices','Bouton « Explorer nos services »'),f('ui.startProject','Bouton « Lancer un projet »'),
  f('ui.requestQuote','Bouton « Demander un devis »'),f('ui.contactUs','Bouton « Nous contacter »'),
 ]});
 g.push({id:'about',title:'À propos',fields:[
  f('ui.aboutLabel','Surtitre'),f('ui.aboutTitleA','Titre — première ligne'),f('ui.aboutPre','Titre — mot avant le bloc (facultatif)'),
  f('ui.aboutBlock','Titre — mot dans le bloc violet'),f('ui.aboutPost','Titre — fin'),f('ui.aboutDesc','Texte principal',true),
  f('ui.brandDesc','Description du studio',true),f('ui.aboutAlt','Texte alternatif de la photo (accessibilité)',true),
  ...Array.from({length:5},(_,i)=>f(`ui.disciplines.${i}`,`Domaine ${i+1}`)),
 ]});
 {
  const sf:Field[]=[
   f('ui.servicesLabel','Surtitre de section'),f('ui.servicesTitleA','Titre — début'),f('ui.servicesTitleB','Titre — mot dans le bloc violet'),
   f('ui.servicesLead','Introduction',true),f('ui.serviceExplore','Lien « Découvrir le service »'),
   f('ui.eventJump','Lien « Couverture d’événements & tarifs »'),f('ui.webFrom','Libellé « À partir de »'),
  ];
  P_SERVICES.forEach(s=>{const n=s.num;
   sf.push(f(`svc.${s.id}.title`,`Service ${n} — titre`),f(`svc.${s.id}.desc`,`Service ${n} — description`,true));
   s.items.forEach((_,j)=>sf.push(f(`svc.${s.id}.items.${j}`,`Service ${n} — prestation ${j+1}`)));
  });
  sf.push(f('web.price','Web — prix de départ'),f('web.note','Web — note sur le prix',true),f('web.cta','Web — bouton « Découvrir nos solutions web »'));
  g.push({id:'services',title:'Services',fields:sf});
 }
 {
  const ef:Field[]=[
   f('ui.eventLabel','Surtitre'),f('ui.eventTitleA','Titre — début'),f('ui.eventTitleB','Titre — mot dans le bloc violet'),
   f('ui.eventLead','Introduction',true),f('ui.eventOptsLabel','Libellé des formules'),f('ui.eventOptionsCta','Bouton devis événement'),
   f('ui.pricingSummaryLabel','Tarifs — surtitre'),f('ui.pricingSummary','Tarifs — titre'),f('ui.pricingNote','Tarifs — sous-titre'),
   f('ui.pricingTableCaption','Tarifs — description du tableau (accessibilité)',true),f('ui.pricingScroll','Tarifs — indication de défilement sur téléphone',true),
   f('ui.pricingAlbumsTitle','Albums — titre'),f('ui.pricingAlbums.0','Albums — ligne 1'),f('ui.pricingAlbums.1','Albums — ligne 2'),
   f('ui.pricingNegotiation','Albums — mention de prix'),f('ui.eventDisclaimer','Mention tarifs',true),
  ];
  P_EVENT_OPTIONS.forEach((o,i)=>{ef.push(f(`ev.${o.id}.title`,`Formule ${i+1} — titre`),f(`ev.${o.id}.desc`,`Formule ${i+1} — description`,true))});
  g.push({id:'events',title:'Couverture d’événements',fields:ef});
 }
 {
  const pf:Field[]=[
   f('ui.packagesLabel','Surtitre de section'),f('ui.packagesTitle','Titre de section'),f('ui.packagesSub','Sous-titre',true),
   f('ui.packN','Libellé « Pack »'),f('ui.packTarget','Libellé « Cible »'),f('ui.packIncludes','Libellé « Inclus »'),f('ui.packCta','Bouton « Demander un devis »'),
  ];
  P_PACKS.forEach(p=>{
   pf.push(f(`pack.${p.id}.title`,`${p.num} — titre`),f(`pack.${p.id}.target`,`${p.num} — cible`));
   p.includes.forEach((_,j)=>pf.push(f(`pack.${p.id}.includes.${j}`,`${p.num} — inclus ${j+1}`)));
  });
  pf.push(f('custom.eyebrow','Sur mesure — surtitre'),f('custom.title','Sur mesure — titre'),f('custom.desc','Sur mesure — description',true),f('custom.cta','Sur mesure — bouton'));
  g.push({id:'packs',title:'Packs créatifs',fields:pf});
 }
 {
  const cf:Field[]=[
   f('ui.cmLabel','Surtitre'),f('ui.cmTitleA','Titre — début'),f('ui.cmTitleB','Titre — mot dans le bloc violet'),f('ui.cmLead','Introduction',true),
   f('ui.cmOneTitle','Services ponctuels — titre'),f('ui.cmMonthTitle','Gestion mensuelle — titre'),
   f('ui.cmMonthNote','Gestion mensuelle — note',true),f('ui.cmLevelLabel','Libellé « Niveau »'),f('ui.cmCta','Bouton « Demander un devis »'),
  ];
  for(let i=0;i<6;i++)cf.push(f(`cm.one.${i}`,`Service ponctuel ${i+1}`));
  P_CM_LEVELS.forEach((lv,i)=>cf.push(f(`cm.level.${lv.id}`,`Niveau ${i+1} (${lv.name.en})`)));
  g.push({id:'cm',title:'Gestion de communauté',fields:cf});
 }
 {
  const wf:Field[]=[
   f('ui.workLabel','Surtitre'),f('ui.workTitleA','Titre — début'),f('ui.workTitleB','Titre — mot dans le bloc violet'),f('ui.workLead','Introduction',true),
   f('ui.workAll','Filtre « Tout »'),f('ui.workFiltersLabel','Description des filtres (accessibilité)'),f('ui.workSample','Badge « Visuel d’exemple »'),
   f('ui.workCountOne','Compteur — singulier'),f('ui.workCountMany','Compteur — pluriel'),f('ui.workNote','Note sous la galerie',true),
  ];
  P_WORK_CATS.forEach(c=>wf.push(f(`workcat.${c.id}`,`Catégorie « ${c.name.fr} »`)));
  g.push({id:'work',title:'Portfolio / Nos réalisations',fields:wf});
 }
 {
  const yf:Field[]=[f('ui.whyLabel','Surtitre'),f('ui.whyTitle1','Titre — première ligne'),f('ui.whyTitle2','Titre — seconde ligne (le mot encadré s’écrit <span class="block">mot</span>)',true)];
  P_WHY.forEach((w,i)=>{yf.push(f(`why.${i}.title`,`Force ${i+1} — titre`),f(`why.${i}.text`,`Force ${i+1} — texte`,true))});
  g.push({id:'why',title:'Pourquoi choisir ICT.RTV ?',fields:yf});
 }
 g.push({id:'cta',title:'Appel à l’action final et pages service',fields:[
  f('ui.ctaLabel','Appel final — surtitre'),f('ui.ctaTitle1','Appel final — titre (ligne 1)'),f('ui.ctaTitle2','Appel final — titre (ligne 2)'),f('ui.ctaDesc','Appel final — texte',true),
  f('ui.sampleCredit','Crédit des visuels d’exemple (bas de page)',true),f('ui.crPhoto','Libellé de crédit photo'),f('ui.heroSample','Mention « visuel d’exemple » dans le hero'),
  f('ui.back','Lien retour vers Créatifs'),f('ui.detailLabel','Surtitre des pages service'),f('ui.included','Titre « Ce que nous proposons »'),
  f('ui.nextService','Libellé « Service suivant »'),f('ui.allServices','Lien « Tous les services »'),
  f('ui.detailCtaTitle','Pages service — titre de l’encadré devis'),f('ui.detailCtaText','Pages service — texte de l’encadré devis',true),
  f('ui.notFound','Message service introuvable'),f('ui.viewService','Libellé « Voir le service »'),
 ]});
 return g;
}
const baseOf=(k:string)=>k.replace(/\.(en|fr)$/,'');
const langOf=(k:string):Lang=>k.endsWith('.fr')?'fr':'en';
export default function Creatives(){
 const def=useMemo(()=>textDefaults(),[]),G=useMemo(()=>buildGroups(),[]);
 const [lang,setLang]=useState<Lang>('fr'),[ov,setOv]=useState<ProdOverrides|null>(null),[err,setErr]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch('/api/admin/production-content',{headers:{'X-Requested-With':'ict-admin'}}).then(r=>{if(!r.ok)throw new Error();return r.json()})
  .then((j:ProdOverrides)=>setOv(j&&typeof j==='object'&&!Array.isArray(j)?j:{})).catch(()=>{setErr('Chargement impossible. Rechargez la page.');setOv({})})},[]);
 if(ov===null)return <p role="status">Chargement…</p>;
 const isSet=(key:string)=>ov[`${key}.${lang}`]!==undefined;
 const changed=(key:string)=>{const v=ov[`${key}.${lang}`];return v!==undefined&&v!==def[key]?.[lang]};
 const val=(key:string)=>ov[`${key}.${lang}`]??def[key]?.[lang]??'';
 const set=(key:string,v:string)=>{setMsg('');setOv(o=>{const n={...o!},k=`${key}.${lang}`;if(v===''||v===def[key]?.[lang])delete n[k];else n[k]=v;return n})};
 const drop=(key:string)=>{setMsg('');setOv(o=>{const n={...o};delete n[`${key}.${lang}`];return n})};
 const clean=()=>{const out:ProdOverrides={};for(const [k,v] of Object.entries(ov)){const b=baseOf(k),l=langOf(k);if(v.trim()&&v!==def[b]?.[l])out[k]=v}return out};
 const save=async()=>{setErr('');setMsg('');setBusy(true);const body=clean();
  try{const r=await fetch('/api/admin/production-content',{method:'PUT',headers:H,body:JSON.stringify(body)});if(!r.ok)throw new Error();
   setOv(body);setMsg('Textes enregistrés. La page Créatifs est à jour.')}catch{setErr('Enregistrement impossible. Réessayez.')}setBusy(false)};
 const resetAll=async()=>{if(!window.confirm('Rétablir tous les textes par défaut de la page Créatifs ?'))return;
  setErr('');setMsg('');setBusy(true);try{const r=await fetch('/api/admin/production-content',{method:'PUT',headers:H,body:'{}'});if(!r.ok)throw new Error();
   setOv({});setMsg('Tous les textes par défaut sont rétablis.')}catch{setErr('Réinitialisation impossible. Réessayez.')}setBusy(false)};
 const count=Object.entries(ov).filter(([k,v])=>v.trim()&&v!==def[baseOf(k)]?.[langOf(k)]).length;
 const bar=()=>(<div className="acts pc-bar">
  <button type="button" className="btn" disabled={busy} onClick={save}>{busy?'Enregistrement…':'Enregistrer les textes'}</button>
  <button type="button" className="btn line" disabled={busy} onClick={resetAll}>Tout rétablir par défaut</button>
  <span className="note">{count?`${count} texte${count>1?'s':''} modifié${count>1?'s':''}`:'Aucun texte modifié'}</span></div>);
 return(<div className="pc-adm">
 <h2>Créatifs — textes de la page</h2>
 <p className="note">Modifiez ici les titres, descriptions et listes de la page Créatifs (hero, à propos, services, événements, packs, gestion de communauté, réalisations, forces, appel à l’action et pages service). Les photos se gèrent dans « Photos et vidéos du site » et les prix de la couverture d’événements dans « Tarifs ». « Réinitialiser » remet un texte par défaut ; cliquez sur « Enregistrer les textes » pour publier.</p>
 <div className="tabs" role="group" aria-label="Langue des textes">
  <button type="button" aria-pressed={lang==='fr'} onClick={()=>setLang('fr')}>Français</button>
  <button type="button" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>English</button>
 </div>
 {bar()}
 {err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="okmsg" role="status">{msg}</p>}
 {G.map((grp,i)=>(<details key={grp.id} className="row pc-g" open={i===0}>
  <summary><strong>{grp.title}</strong></summary>
  <div className="pc-grid">{grp.fields.map(fl=>{const id=`pc-${fl.key}-${lang}`;
   return(<div key={fl.key} className={'pc-field'+(fl.area?' pc-wide':'')}>
    <label htmlFor={id}>{fl.label}{changed(fl.key)&&<span className="pc-mod">modifié</span>}</label>
    {fl.area?<textarea id={id} rows={3} value={val(fl.key)} onChange={e=>set(fl.key,e.target.value)}/>
     :<input id={id} value={val(fl.key)} onChange={e=>set(fl.key,e.target.value)}/>}
    {isSet(fl.key)&&<button type="button" className="linkbtn pc-reset" onClick={()=>drop(fl.key)}>Réinitialiser</button>}
   </div>)})}</div>
 </details>))}
 {bar()}
 </div>);
}
