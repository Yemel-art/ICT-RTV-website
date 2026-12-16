import {useEffect,useMemo,useState} from 'react';
/* « Photos et vidéos du site »: every image and video slot of the public site, each shown exactly as the site shows it
   right now (your photo, or the example photo / borrowed photo / tile shown while it is empty), at its real shape,
   with where it appears and a link to that page. Replacing shows the current and the new picture side by side
   before anything changes on the site. */
type Media={id:number;path:string;credit:string};
type Row={id:string;label:string;page:string;kind:'image'|'video';media:Media|null};
type Show={slug:string;published:boolean;media:{path:string}|null;data:Record<string,any>};
type Live={path?:string;kind:'mine'|'example'|'borrowed'|'tile'|'none'|'off';note:string};
const H={'X-Requested-With':'ict-admin'};
const PAGES:[string,string][]=[['home','Accueil'],['split','Production / Média'],['about','À propos'],['services','Services médias'],['menu','Menu (aperçus au survol des liens)']];
const SHOWN=['Le Journal','Our Genius','Conseil étudiant','Micro-trottoir','Angle Mort','YAHBAD'];
const CATN:Record<string,string>={weddings:'Mariages',birthdays:'Anniversaires',meetings:'Réunions',conferences:'Conférences',concerts:'Concerts'};
const MENUN:Record<string,string>={home:'Accueil',about:'À propos',radio:'Radio',tv:'TV & Émissions',news:'Actualités',events:'Événements',podcasts:'Podcasts',music:'Musique',team:'Notre équipe',services:'Services médias',contact:'Contact'};
const MENU_FB:Record<string,string>={about:'about.main',tv:'home.shows.1',services:'services.weddings.photo',home:'home.moments.1'};
const slug=(n:string)=>n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/* Where each slot appears, its shape, the page to open, and what the site shows while it is empty (mirrors Home, Split, Slides, Nav, Sides). */
function meta(id:string,all:Record<string,Row>,shows:Show[]):{title:string;where:string;ratio:string;url:string;live:Live}{
 const mine=all[id]?.media,own=(note='Votre photo, en ligne')=>({path:mine!.path,kind:'mine' as const,note});
 let m:{title:string;where:string;ratio:string;url:string;empty:Live};
 const n=Number(id.split('.').pop());
 if(id.startsWith('home.hero.slide.')){const anyMine=[1,2,3,4,5,6].some(i=>all['home.hero.slide.'+i]?.media),side=n%2?'Production (gauche)':'Média (droite)';
  m={title:`Diaporama d’ouverture · photo ${n}`,where:`Accueil, tout premier écran, sous le slogan : défile dans la moitié ${side}, après la photo principale de ce côté.`,ratio:'16/9',url:'/fr',
   empty:anyMine?{kind:'none',note:'Vide : rien ne s’affiche ici (seules vos photos défilent dès que vous en avez ajouté une).'}:{path:`/placeholders/hero-${n}.jpg`,kind:'example',note:'Photo d’exemple affichée tant qu’aucune photo de diaporama n’est ajoutée.'}}}
 else if(id.startsWith('split.')){const s=id.slice(6),t=s==='production'?'Production':'Média';
  m={title:`Photo principale · ${t}`,where:`Accueil, premier écran : première photo de la moitié ${t}. Aussi en haut de la page ${t}. Sur téléphone elle est recadrée en hauteur : gardez le sujet au centre.`,ratio:'16/9',url:'/fr/'+s,
   empty:{path:`/placeholders/split-${s}.jpg`,kind:'example',note:'Photo d’exemple affichée en attendant la vôtre.'}}}
 else if(id==='home.hero.video'||id==='home.hero.still')m={title:id.endsWith('video')?'Vidéo d’ouverture':'Image fixe d’ouverture',where:'Plus affichée depuis que l’écran partagé Production / Média ouvre l’accueil. Gardée pour plus tard.',ratio:'16/9',url:'/fr',empty:{kind:'off',note:'Non affichée sur le site.'}};
 else if(id.startsWith('home.shows.')){const nm=SHOWN[n-1],it=shows.find(x=>x.published&&(x.slug===slug(nm)||slug(String(x.data.name||''))===slug(nm))),p=it?.media&&!/\.mp4$/i.test(it.media.path)?it.media.path:'';
  m={title:`Émission · ${nm}`,where:`Accueil, galerie des émissions : carte n°${n} « ${nm} ». Le menu « TV & Émissions » reprend la carte 1 s’il n’a pas son propre aperçu.`,ratio:'4/5',url:'/fr',
   empty:p?{path:p,kind:'borrowed',note:`Vide : la photo de l’émission (onglet Émissions) s’affiche à la place.`}:{kind:'tile',note:'Vide : une tuile « photo à venir » s’affiche.'}}}
 else if(id.startsWith('home.moments.'))m={title:`Moments · n°${n}`,where:`Accueil, chapitre « Moments » : tuile n°${n} des deux rangées qui défilent.`,ratio:'3/2',url:'/fr',empty:{kind:'tile',note:'Vide : une tuile « photo à venir » s’affiche.'}};
 else if(id==='about.main')m={title:'À propos · image principale',where:'Page À propos, sous le texte d’introduction.',ratio:'16/9',url:'/fr/a-propos',empty:{kind:'none',note:'Vide : rien ne s’affiche à cet endroit.'}};
 else if(id==='production.extra')m={title:'Production · Aussi (albums, tirages)',where:'Page Production, dernière ligne « Aussi » : albums photo et agrandissements.',ratio:'1/1',url:'/fr/production',
   empty:{path:'/placeholders/hero-1.jpg',kind:'example',note:'Photo d’exemple affichée en attendant la vôtre.'}};
 else if(id.startsWith('services.')){const c=id.split('.')[1];
  m={title:`Services · ${CATN[c]||c}`,where:`Page Services médias, en tête de la catégorie « ${CATN[c]||c} », et dans la liste de la page Production.`,ratio:'1/1',url:'/fr/services-medias',
   empty:{kind:'none',note:'Vide : rien sur Services médias ; une photo d’exemple sur la page Production.'}}}
 else{const k=id.split('.')[1],fb=MENU_FB[k],fm=fb?all[fb]?.media:null;
  m={title:`Menu · ${MENUN[k]||k}`,where:`Menu plein écran : aperçu qui apparaît quand on survole le lien « ${MENUN[k]||k} ».`,ratio:'4/5',url:'/fr',
   empty:fm?{path:fm.path,kind:'borrowed',note:`Vide : reprend la photo « ${all[fb]?.label.split('(')[0].trim()} ».`}:{kind:'tile',note:'Vide : un bloc numéroté s’affiche.'}}}
 return {title:m.title,where:m.where,ratio:m.ratio,url:m.url,live:m.empty.kind==='off'?(mine?{...own('Votre fichier (non affiché sur le site actuellement)'),kind:'off'}:m.empty):mine?own():m.empty}}
const BADGE:Record<Live['kind'],string>={mine:'Votre photo · en ligne',example:'Photo d’exemple',borrowed:'Reprise d’ailleurs',tile:'Tuile « à venir »',none:'Rien d’affiché',off:'Non utilisé'};
function Preview({live,ratio,video,label}:{live:Live;ratio:string;video?:boolean;label:string}){
 return(<figure className={'slot-pv k-'+live.kind} style={{aspectRatio:ratio}}>
 {live.path?(video?<video src={live.path} muted playsInline controls preload="metadata" aria-label={'Vidéo actuelle : '+label}/>:<a href={live.path} target="_blank" rel="noreferrer" title="Ouvrir en grand"><img src={live.path} alt={'Actuellement : '+label} loading="lazy"/></a>)
  :<div className="slot-empty"><span className="label">{live.kind==='tile'?'Photo à venir':live.kind==='off'?'Non utilisé':'Rien ici'}</span></div>}
 <figcaption className="slot-badge">{BADGE[live.kind]}</figcaption></figure>)}
function SlotCard({r,all,shows,onDone}:{r:Row;all:Record<string,Row>;shows:Show[];onDone:()=>void}){
 const m=meta(r.id,all,shows),vid=r.kind==='video';
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(''),[credit,setCredit]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[rm,setRm]=useState(false),[ok,setOk]=useState('');
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 const put=(mediaId:number|null)=>fetch('/api/admin/slots/'+r.id,{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({mediaId})});
 const pick=(f?:File)=>{setErr('');setOk('');if(!f)return;if(vid?f.type!=='video/mp4':!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr(vid?'Une vidéo MP4 est attendue.':'Format refusé (JPEG, PNG ou WebP).');return}
  setFile(f);setUrl(URL.createObjectURL(f));setCredit(r.media?.credit||'')};
 const cancel=()=>{setFile(null);setUrl('')};
 const confirm=async()=>{if(!file)return;setBusy(true);setErr('');try{const fd=new FormData();fd.append('credit',credit);fd.append('file',file);
  const u=await fetch('/api/admin/media',{method:'POST',headers:H,body:fd});if(!u.ok)throw new Error(u.status===415?(vid?'Format refusé (MP4 attendu).':'Format refusé (JPEG, PNG ou WebP).'):u.status===413?'Fichier trop volumineux.':'Téléversement impossible.');
  const md=await u.json();if(md.kind!==r.kind)throw new Error(vid?'Une vidéo MP4 est attendue.':'Une image est attendue.');if(!(await put(md.id)).ok)throw new Error('Association impossible.');
  cancel();setOk('Remplacé. C’est en ligne.');onDone()}catch(x){setErr((x as Error).message)}setBusy(false)};
 const size=file?(file.size/1048576).toFixed(1)+' Mo':'';
 return(<article className={'slot'+(file?' cmp':'')} id={'slot-'+r.id}>
 <div className="slot-media">{file?<><div><p className="label">Actuellement</p><Preview live={m.live} ratio={m.ratio} video={vid} label={m.title}/></div><span className="slot-arrow" aria-hidden="true">→</span>
  <div><p className="label">Nouvelle {vid?'vidéo':'photo'} · pas encore en ligne</p><figure className="slot-pv k-new" style={{aspectRatio:m.ratio}}>{vid?<video src={url} muted playsInline controls/>:<img src={url} alt="Nouvelle photo choisie"/>}<figcaption className="slot-badge">Aperçu au format du site</figcaption></figure></div></>
  :<Preview live={m.live} ratio={m.ratio} video={vid} label={m.title}/>}</div>
 <div className="slot-info"><h4>{m.title}</h4><p className="slot-where">{m.where}</p><p className="note">{m.live.note}{r.media?.credit?` · Crédit : ${r.media.credit}`:''}</p>
 <p className="slot-meta"><span>Format {m.ratio.replace('/',':')}</span><span>{vid?'Vidéo MP4, sans son':'JPEG, PNG ou WebP'}</span><a href={m.url} target="_blank" rel="noreferrer">Voir sur le site ↗</a></p>
 {file?<div className="slot-act"><p className="note">{file.name} · {size}</p>
  <div className="f"><label htmlFor={'c-'+r.id}>{vid?'Crédit vidéo':'Crédit photo'} (affiché sur le site)</label><input id={'c-'+r.id} value={credit} onChange={e=>setCredit(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
  <div className="acts"><button className="btn" disabled={busy} onClick={confirm}>{busy?'Envoi…':'Confirmer le remplacement'}</button><button className="btn line" disabled={busy} onClick={cancel}>Annuler</button></div></div>
 :<div className="acts"><label className="btn file">{r.media?'Remplacer…':'Ajouter…'}<input type="file" accept={vid?'video/mp4':'image/jpeg,image/png,image/webp'} aria-label={(r.media?'Remplacer ':'Ajouter ')+m.title} onChange={e=>{pick(e.target.files?.[0]);e.target.value=''}}/></label>
  {r.media&&(rm?<><button className="btn line" disabled={busy} onClick={async()=>{setBusy(true);await put(null);setRm(false);setBusy(false);onDone()}}>Confirmer le retrait</button><button className="btn line" onClick={()=>setRm(false)}>Annuler</button><span className="note">Après retrait : {meta(r.id,{...all,[r.id]:{...r,media:null}},shows).live.note.replace(/^Vide : /,'')}</span></>:<button className="btn line" onClick={()=>setRm(true)}>Retirer</button>)}</div>}
 {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}</div></article>)}
export default function Slots(){const [rows,setRows]=useState<Row[]>([]),[shows,setShows]=useState<Show[]>([]),[err,setErr]=useState(''),[pg,setPg]=useState('all'),[only,setOnly]=useState(false);
 const load=()=>fetch('/api/admin/slots',{headers:H}).then(r=>r.json()).then(setRows).catch(()=>setErr('Chargement impossible.'));
 useEffect(()=>{load();fetch('/api/admin/items/shows',{headers:H}).then(r=>r.ok?r.json():[]).then(setShows).catch(()=>{})},[]);
 const all=useMemo(()=>Object.fromEntries(rows.map(r=>[r.id,r])),[rows]);
 const used=rows.filter(r=>!r.id.startsWith('home.hero.video')&&r.id!=='home.hero.still'),mine=used.filter(r=>r.media).length;
 const off=(r:Row)=>r.id==='home.hero.video'||r.id==='home.hero.still';
 const vis=(r:Row)=>(pg==='all'||r.page===pg)&&(!only||!r.media);
 return(<div className="slots"><h2>Photos et vidéos du site</h2>
 <p className="note">Chaque emplacement est montré tel qu’il apparaît sur le site en ce moment, au bon format. Quand vous choisissez un fichier, l’actuel et le nouveau s’affichent côte à côte : rien ne change sur le site avant « Confirmer ». Crédit visible sur le site ; consentement des personnes photographiées requis.</p>
 <p className="slot-sum"><strong>{mine}</strong> / {used.length} emplacements avec vos propres photos.</p>
 <div className="tabs" role="group" aria-label="Filtrer par page"><button aria-pressed={pg==='all'} onClick={()=>setPg('all')}>Tout</button>{PAGES.map(([k,l])=><button key={k} aria-pressed={pg===k} onClick={()=>setPg(k)}>{l} ({used.filter(r=>r.page===k&&r.media).length}/{used.filter(r=>r.page===k).length})</button>)}
 <label className="chk"><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/>Seulement les emplacements sans votre photo</label></div>
 {err&&<p className="err" role="alert">{err}</p>}
 {PAGES.map(([p,l])=>{const list=rows.filter(r=>r.page===p&&vis(r)&&!(r.id==='home.hero.video'||r.id==='home.hero.still'));return list.length?(<section key={p}><h3>{l}</h3><div className="slot-grid">{list.map(r=><SlotCard key={r.id} r={r} all={all} shows={shows} onDone={load}/>)}</div></section>):null})}
 {(pg==='all'||pg==='home')&&!only&&<details className="row"><summary>Emplacements non utilisés actuellement (vidéo et image fixe d’ouverture)</summary><div className="slot-grid">{rows.filter(r=>r.id==='home.hero.video'||r.id==='home.hero.still').map(r=><SlotCard key={r.id} r={r} all={all} shows={shows} onDone={load}/>)}</div></details>}</div>)}
