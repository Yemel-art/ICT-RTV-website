import {useEffect,useMemo,useState} from 'react';import {ytId} from '../yt';import Cropper from './Cropper';import {uploadMedia,UploadBar} from './upload';import type {UploadProgress} from './upload';
/* « Photos et vidéos du site »: every image slot of the public site, each shown exactly as the site shows it right
   now (your photo, or the example photo / borrowed photo / tile shown while it is empty), at its real shape,
   with where it appears and a link to that page. Replacing shows the current and the new picture side by side
   before anything changes on the site.
   Videos are no longer hosted on the server (28 Dec 2026): the old video slot is read-only (an existing file stays
   readable and is never deleted); a YouTube link replaces a photo on the home split (click-to-load, youtube-nocookie). */
type Media={id:number;path:string;thumb?:string|null;credit:string};
type Row={id:string;label:string;page:string;kind:'image'|'video';media:Media|null};
type Show={slug:string;published:boolean;media:{path:string;thumb?:string|null}|null;data:Record<string,any>};
type Live={path?:string;thumb?:string;kind:'mine'|'example'|'borrowed'|'tile'|'none'|'off';note:string};
const H={'X-Requested-With':'ict-admin'};
/* Format d'affichage de chaque emplacement (partagé avec Pages du site pour le recadrage avant envoi). */
export function slotRatio(id:string):string{
 if(id.startsWith('split.')||id.startsWith('home.hero.')||id==='about.main')return '16/9';
 if(id.startsWith('home.shows.')||id.startsWith('menu.'))return '4/5';
 if(id.startsWith('home.moments.'))return '3/2';
 if(id==='production.about'||id.startsWith('production.svc.')||id.startsWith('production.work.'))return '4/3';
 if(id==='production.event')return '16/10';
 if(id.startsWith('services.'))return '1/1';
 return '3/2';
}
const PAGES:[string,string][]=[['split','Créatifs / Média'],['production','Créatifs'],['media','Média'],['about','À propos'],['services','Services médias'],['menu','Menu (aperçus au survol des liens)']];
const PSVC:Record<string,{n:string;id:string;fb:string}>={audiovisual:{n:'Audiovisuel',id:'audiovisual-production',fb:'/production/svc-audiovisual.webp'},digital:{n:'Communication digitale',id:'digital-communication',fb:'/production/svc-digital.webp'},graphic:{n:'Design graphique & branding',id:'graphic-design-branding',fb:'/production/svc-graphic.webp'},web:{n:'Conception & développement web',id:'web-design-development',fb:'/production/svc-web.webp'},creative:{n:'Solutions créatives',id:'creative-solutions',fb:'/production/svc-creative.webp'}};
const PWORK=['Photographie','Couverture d’événements','Design graphique','Communication digitale','Vidéographie','Branding','Design de sites web','Couverture d’événements','Photographie','Design graphique','Design de sites web','Communication digitale','Vidéographie','Branding'];
const SHOWN=['Le Journal','Our Genius','Conseil étudiant','Micro-trottoir','Angle Mort','YAHBAD'];
const CATN:Record<string,string>={weddings:'Mariages',birthdays:'Anniversaires',meetings:'Réunions',conferences:'Conférences',concerts:'Concerts'};
const MENUN:Record<string,string>={home:'Accueil',about:'À propos',radio:'Programmes',tv:'Émissions',news:'Actualités',events:'Événements',podcasts:'Podcasts',music:'Musique',team:'Notre équipe',services:'Services médias',contact:'Contact'};
const MENU_FB:Record<string,string>={about:'about.main',tv:'home.shows.1',services:'services.weddings.photo',home:'home.moments.1'};
const slug=(n:string)=>n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/* Where each slot appears, its shape, the page to open, and what the site shows while it is empty (mirrors Home, Split, Nav, Sides). */
function meta(id:string,all:Record<string,Row>,shows:Show[]):{title:string;where:string;ratio:string;url:string;live:Live}{
 const mine=all[id]?.media,own=(note='Votre photo, en ligne')=>({path:mine!.path,thumb:mine!.thumb||undefined,kind:'mine' as const,note});
 let m:{title:string;where:string;ratio:string;url:string;empty:Live};
 const n=Number(id.split('.').pop());
 if(id.startsWith('split.')){const s=id.slice(6),t=s==='production'?'Créatifs':'Média';
  m={title:`Photo principale · ${t}`,where:`Accueil, premier écran : photo du côté ${t} (${s==='production'?'à droite':'à gauche'}). Aussi en haut de la page ${t}. Sur téléphone, les deux côtés restent côte à côte : gardez le sujet au centre. Une vidéo YouTube peut remplacer cette photo sur l’accueil (champ sous la photo).`,ratio:'16/9',url:'/fr/'+s,
   empty:{path:`/placeholders/split-${s}.jpg`,kind:'example',note:'Photo d’exemple affichée en attendant la vôtre.'}}}
 else if(id==='home.hero.video'||id==='home.hero.still')m={title:id.endsWith('video')?'Vidéo d’ouverture (archive)':'Image fixe d’ouverture',where:id.endsWith('video')?'Plus affichée depuis que l’écran partagé Créatifs / Média ouvre l’accueil. Les vidéos ne sont plus hébergées sur le site ; un éventuel fichier existant reste lisible et n’est pas supprimé.':'Plus affichée depuis que l’écran partagé Créatifs / Média ouvre l’accueil. Gardée pour plus tard.',ratio:'16/9',url:'/fr',empty:{kind:'off',note:'Non affichée sur le site.'}};
 else if(id.startsWith('home.shows.')){const nm=SHOWN[n-1],it=shows.find(x=>x.published&&(x.slug===slug(nm)||slug(String(x.data.name||''))===slug(nm))),mm=it?.media&&!/\.mp4$/i.test(it.media.path)?it.media:null;
  m={title:`Émission · ${nm}`,where:`Page Média, galerie des émissions : carte n°${n} « ${nm} ». Le menu « Émissions » reprend la carte 1 s’il n’a pas son propre aperçu.`,ratio:'4/5',url:'/fr/media',
   empty:mm?{path:mm.path,thumb:mm.thumb||undefined,kind:'borrowed',note:`Vide : la photo de l’émission (onglet Émissions) s’affiche à la place.`}:{kind:'tile',note:'Vide : une tuile « photo à venir » s’affiche.'}}}
 else if(id.startsWith('home.moments.'))m={title:`Moments · n°${n}`,where:`Page Média, chapitre « Moments » : tuile n°${n} des deux rangées qui défilent.`,ratio:'3/2',url:'/fr/media',empty:{kind:'tile',note:'Vide : une tuile « photo à venir » s’affiche.'}};
 else if(id==='about.main')m={title:'À propos · image principale',where:'Page À propos, sous le texte d’introduction.',ratio:'16/9',url:'/fr/a-propos',empty:{kind:'none',note:'Vide : rien ne s’affiche à cet endroit.'}};
 else if(id==='production.about')m={title:'Créatifs · À propos',where:'Page Créatifs, section « À propos » : grande photo à côté du texte.',ratio:'4/3',url:'/fr/production',
  empty:{path:'/production/about.webp',kind:'example',note:'Photo d’exemple (Nappy.co) affichée en attendant la vôtre.'}};
 else if(id.startsWith('production.svc.')){const v=PSVC[id.slice(15)]||{n:id.slice(15),id:id.slice(15),fb:''};
  m={title:`Créatifs · Service ${v.n}`,where:`Page Créatifs, carte du service « ${v.n} » et en tête de sa page de détail.`,ratio:'4/3',url:'/fr/production/'+v.id,
   empty:{path:v.fb,kind:'example',note:'Photo d’exemple (Nappy.co) affichée en attendant la vôtre.'}}}
 else if(id==='production.event')m={title:'Créatifs · Couverture d’événements',where:'Page Créatifs, section « Couverture d’événements » : photo d’illustration. Aussi sur la page détail Audiovisuel.',ratio:'16/10',url:'/fr/production#event-coverage',
  empty:{path:'/production/event-coverage.webp',kind:'example',note:'Photo d’exemple (Nappy.co) affichée en attendant la vôtre.'}};
 else if(id.startsWith('production.work.')){const c=PWORK[n-1]||'';
  m={title:`Créatifs · Portfolio n°${n}`,where:`Page Créatifs, portfolio « Nos réalisations » : visuel n°${n}${c?` (${c})`:''}.`,ratio:'4/3',url:'/fr/production#work',
   empty:{path:`/production/work-${n}.webp`,kind:'example',note:'Visuel d’exemple (Nappy.co) affiché en attendant votre propre projet.'}}}
 else if(id.startsWith('services.')){const c=id.split('.')[1];
  m={title:`Services · ${CATN[c]||c}`,where:`Page Services médias, en tête de la catégorie « ${CATN[c]||c} ».`,ratio:'1/1',url:'/fr/services-medias',
   empty:{kind:'none',note:'Vide : rien ne s’affiche à cet endroit sur Services médias.'}}}
 else{const k=id.split('.')[1],fb=MENU_FB[k],fm=fb?all[fb]?.media:null;
  m={title:`Menu · ${MENUN[k]||k}`,where:`Menu plein écran : aperçu qui apparaît quand on survole le lien « ${MENUN[k]||k} ».`,ratio:'4/5',url:'/fr',
   empty:fm?{path:fm.path,thumb:fm.thumb||undefined,kind:'borrowed',note:`Vide : reprend la photo « ${all[fb]?.label.split('(')[0].trim()} ».`}:{kind:'tile',note:'Vide : un bloc numéroté s’affiche.'}}}
 return {title:m.title,where:m.where,ratio:m.ratio,url:m.url,live:m.empty.kind==='off'?(mine?{...own('Votre fichier (non affiché sur le site actuellement)'),kind:'off'}:m.empty):mine?own():m.empty}}
const BADGE:Record<Live['kind'],string>={mine:'Votre photo · en ligne',example:'Photo d’exemple',borrowed:'Reprise d’ailleurs',tile:'Tuile « à venir »',none:'Rien d’affiché',off:'Non utilisé'};
function Preview({live,ratio,video,label}:{live:Live;ratio:string;video?:boolean;label:string}){
 return(<figure className={'slot-pv k-'+live.kind} style={{aspectRatio:ratio}}>
 {live.path?(video?<video src={live.path} muted playsInline controls preload="metadata" aria-label={'Vidéo actuelle : '+label}/>:<a href={live.path} target="_blank" rel="noreferrer" title="Ouvrir en grand"><img src={live.thumb||live.path} alt={'Actuellement : '+label} loading="lazy" decoding="async"/></a>)
  :<div className="slot-empty"><span className="label">{live.kind==='tile'?'Photo à venir':live.kind==='off'?'Non utilisé':'Rien ici'}</span></div>}
 <figcaption className="slot-badge">{BADGE[live.kind]}</figcaption></figure>)}
/* Home screen: an optional YouTube video per side (Production / Media), loaded only on click (youtube-nocookie) instead of the photo. */
function HeroYt({side,value,onSaved}:{side:'media'|'production';value:string;onSaved:(v:string)=>void}){
 const [v,setV]=useState(value),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[ok,setOk]=useState(''),[url,setUrl]=useState(value);
 useEffect(()=>{setV(value);setUrl(value)},[value]);
 const name=side==='media'?'Média':'Créatifs',id=ytId(v),bad=!!v.trim()&&!id;
 const save=async(val:string)=>{setBusy(true);setErr('');setOk('');try{const r=await fetch('/api/admin/hero',{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({side,url:val})});
  if(!r.ok)throw new Error(r.status===400?'Lien YouTube non reconnu.':'Enregistrement impossible.');const j=await r.json();const u=side==='media'?j.media||'':j.production||'';onSaved(u);setUrl(u);setOk(u?'Vidéo enregistrée : un bouton « Lire la vidéo » s’affiche sur l’accueil, du côté '+name+'. Le lecteur YouTube ne se charge qu’au clic (youtube-nocookie.com).':'Vidéo retirée : la photo est affichée sur l’accueil.');}catch(x){setErr((x as Error).message)}setBusy(false)};
 return(<div className="slot-yt"><p className="label">Vidéo YouTube à la place de la photo (facultatif)</p>
 <p className="note">Collez un lien YouTube (youtube.com/watch?v=…, youtu.be/… ou Shorts). La vidéo est proposée sur l’accueil du côté {name} : la photo reste affichée et le lecteur (youtube-nocookie.com, sans cookie publicitaire) n’est chargé qu’au clic sur « Lire la vidéo ». Sans vidéo, la photo seule s’affiche.</p>
 {url&&<p className="note">Vidéo en ligne actuellement : <span className="mono">{url}</span></p>}
 <div className="f"><label htmlFor={'yt-'+side}>Lien de la vidéo YouTube</label><input id={'yt-'+side} value={v} onChange={e=>{setV(e.target.value);setErr('');setOk('')}} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" spellCheck={false}/></div>
 {bad&&<p className="err">Lien YouTube non reconnu.</p>}{err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}
 <div className="acts"><button type="button" className="btn" disabled={busy||bad||v.trim()===url} onClick={()=>save(v.trim())}>{busy?'Enregistrement…':'Enregistrer la vidéo'}</button>
  {url&&<button type="button" className="btn line" disabled={busy} onClick={()=>{setV('');save('')}}>Retirer la vidéo</button>}</div>
 </div>)}
function SlotCard({r,all,shows,onDone,yt,onYt}:{r:Row;all:Record<string,Row>;shows:Show[];onDone:()=>void;yt?:string;onYt?:(v:string)=>void}){
 const m=meta(r.id,all,shows),vid=r.kind==='video';
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(''),[credit,setCredit]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[rm,setRm]=useState(false),[ok,setOk]=useState(''),[crop,setCrop]=useState<File|null>(null),[prog,setProg]=useState<UploadProgress|null>(null);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 const put=(mediaId:number|null)=>fetch('/api/admin/slots/'+r.id,{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({mediaId})});
 const apply=(f:File)=>{setFile(f);setUrl(URL.createObjectURL(f));setCredit(r.media?.credit||'')};
 const pick=(f?:File)=>{setErr('');setOk('');if(!f)return;if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setErr('Format refusé (JPEG, PNG ou WebP). Les vidéos ne sont plus hébergées sur le site : publiez sur YouTube et collez le lien.');return}
  setCrop(f)};/* photos open in the cropper first; the upload only starts after the crop is confirmed (or skipped) */
 const cancel=()=>{setFile(null);setUrl('');setCrop(null);setProg(null)};
 const confirm=async()=>{if(!file)return;setBusy(true);setErr('');setProg({phase:'upload',percent:0});try{
  const md=await uploadMedia(file,credit,setProg);if(md.kind!=='image')throw new Error('Une image est attendue.');if(!(await put(md.id)).ok)throw new Error('Association impossible.');
  cancel();setOk('Remplacé. C’est en ligne.');onDone()}catch(x){setErr((x as Error).message);setProg(null)}setBusy(false)};
 const size=file?(file.size<1048576?Math.max(1,Math.round(file.size/1024))+' Ko':(file.size/1048576).toFixed(1)+' Mo'):'';
 if(vid)return(<><article className="slot" id={'slot-'+r.id}>
  <div className="slot-media"><Preview live={m.live} ratio={m.ratio} video label={m.title}/></div>
  <div className="slot-info"><h4>{m.title}</h4><p className="slot-where">{m.where}</p><p className="note">{m.live.note}{r.media?.credit?` · Crédit : ${r.media.credit}`:''}</p>
  <p className="note">Les vidéos ne sont plus hébergées sur le site : publiez sur YouTube et collez le lien (champs « Lien YouTube » de l’accueil et des contenus). Un éventuel fichier existant reste lisible et n’est pas supprimé.</p>
  <p className="slot-meta"><span>Format {m.ratio.replace('/',':')}</span><span>Archive (lecture seule)</span><a href={r.media?.path||m.url} target="_blank" rel="noreferrer">Voir sur le site ↗</a></p></div></article></>);
 return(<><article className={'slot'+(file?' cmp':'')} id={'slot-'+r.id}>
 <div className="slot-media">{file?<><div><p className="label">Actuellement</p><Preview live={m.live} ratio={m.ratio} label={m.title}/></div><span className="slot-arrow" aria-hidden="true">→</span>
  <div><p className="label">Nouvelle photo · pas encore en ligne</p><figure className="slot-pv k-new" style={{aspectRatio:m.ratio}}><img src={url} alt="Nouvelle photo choisie"/><figcaption className="slot-badge">Aperçu au format du site</figcaption></figure></div></>
  :<Preview live={m.live} ratio={m.ratio} label={m.title}/>}</div>
 <div className="slot-info"><h4>{m.title}</h4><p className="slot-where">{m.where}</p><p className="note">{m.live.note}{r.media?.credit?` · Crédit : ${r.media.credit}`:''}</p>
 <p className="slot-meta"><span>Format {m.ratio.replace('/',':')}</span><span>JPEG, PNG ou WebP</span><a href={m.url} target="_blank" rel="noreferrer">Voir sur le site ↗</a></p>
 {r.id.startsWith('split.')&&onYt&&<HeroYt side={r.id.slice(6) as 'media'|'production'} value={yt||''} onSaved={onYt}/>}
 {file?<div className="slot-act"><p className="note">{file.name} · {size}</p>
  <div className="f"><label htmlFor={'c-'+r.id}>Crédit photo (affiché sur le site)</label><input id={'c-'+r.id} value={credit} disabled={busy} onChange={e=>setCredit(e.target.value)} placeholder="Nom / ICT.RTV"/></div>
   <UploadBar progress={prog} label="Envoi de la photo"/>
  <div className="acts"><button className="btn" disabled={busy} onClick={confirm}>{busy?(prog?.phase==='process'?'Nettoyage…':'Envoi…'):'Confirmer le remplacement'}</button><button className="btn line" disabled={busy} onClick={cancel}>Annuler</button></div></div>
 :<div className="acts"><label className="btn file">{r.media?'Remplacer…':'Ajouter…'}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={(r.media?'Remplacer ':'Ajouter ')+m.title} onChange={e=>{pick(e.target.files?.[0]);e.target.value=''}}/></label>
  {r.media&&(rm?<><button className="btn line" disabled={busy} onClick={async()=>{setBusy(true);await put(null);setRm(false);setBusy(false);onDone()}}>Confirmer le retrait</button><button className="btn line" onClick={()=>setRm(false)}>Annuler</button><span className="note">Après retrait : {meta(r.id,{...all,[r.id]:{...r,media:null}},shows).live.note.replace(/^Vide : /,'')}</span></>:<button className="btn line" onClick={()=>setRm(true)}>Retirer</button>)}</div>}
 {err&&<p className="err" role="alert">{err}</p>}{ok&&<p className="okmsg" role="status">{ok}</p>}</div></article>
 {crop&&<Cropper file={crop} ratio={m.ratio} allowFormats label={m.title} onCancel={()=>setCrop(null)} onDone={({file:f})=>{setCrop(null);apply(f)}}/>}</>)}
export default function Slots(){const [rows,setRows]=useState<Row[]>([]),[shows,setShows]=useState<Show[]>([]),[err,setErr]=useState(''),[pg,setPg]=useState('all'),[only,setOnly]=useState(false),[hero,setHero]=useState({media:'',production:''});
 const load=()=>fetch('/api/admin/slots',{headers:H}).then(r=>r.json()).then(setRows).catch(()=>setErr('Chargement impossible.'));
 useEffect(()=>{load();fetch('/api/admin/items/shows',{headers:H}).then(r=>r.ok?r.json():[]).then(setShows).catch(()=>{});
  fetch('/api/admin/hero',{headers:H}).then(r=>r.ok?r.json():null).then(h=>h&&setHero({media:h.media||'',production:h.production||''})).catch(()=>{})},[]);
 const all=useMemo(()=>Object.fromEntries(rows.map(r=>[r.id,r])),[rows]);
 const used=rows.filter(r=>!r.id.startsWith('home.hero.video')&&r.id!=='home.hero.still'),mine=used.filter(r=>r.media).length;
 const vis=(r:Row)=>(pg==='all'||r.page===pg)&&(!only||!r.media);
 return(<div className="slots"><h2>Photos et vidéos du site</h2>
 <p className="note">Chaque emplacement est montré tel qu’il apparaît sur le site en ce moment, au bon format. Quand vous choisissez une photo, un cadre de recadrage s’ouvre d’abord à ce format : glissez et zoomez pour choisir la partie visible avant l’envoi. Ensuite l’actuel et le nouveau s’affichent côte à côte : rien ne change sur le site avant « Confirmer ». Crédit visible sur le site ; consentement des personnes photographiées requis. Les vidéos ne sont plus hébergées sur le serveur : utilisez un lien YouTube (lecteur chargé au clic, youtube-nocookie.com).</p>
 <p className="slot-sum"><strong>{mine}</strong> / {used.length} emplacements avec vos propres photos.</p>
 <div className="tabs" role="group" aria-label="Filtrer par page"><button aria-pressed={pg==='all'} onClick={()=>setPg('all')}>Tout</button>{PAGES.map(([k,l])=><button key={k} aria-pressed={pg===k} onClick={()=>setPg(k)}>{l} ({used.filter(r=>r.page===k&&r.media).length}/{used.filter(r=>r.page===k).length})</button>)}
 <label className="chk"><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/>Seulement les emplacements sans votre photo</label></div>
 {err&&<p className="err" role="alert">{err}</p>}
 {PAGES.map(([p,l])=>{const list=rows.filter(r=>r.page===p&&vis(r)&&!(r.id==='home.hero.video'||r.id==='home.hero.still'));return list.length?(<section key={p}><h3>{l}</h3><div className="slot-grid">{list.map(r=><SlotCard key={r.id} r={r} all={all} shows={shows} onDone={load}
  yt={r.id==='split.media'?hero.media:r.id==='split.production'?hero.production:undefined} onYt={r.id.startsWith('split.')?v=>setHero(h=>({...h,[r.id.slice(6)]:v})):undefined}/>)}</div></section>):null})}
 {(pg==='all'||pg==='home')&&!only&&<details className="row"><summary>Emplacements non utilisés actuellement (vidéo et image fixe d’ouverture)</summary><div className="slot-grid">{rows.filter(r=>r.id==='home.hero.video'||r.id==='home.hero.still').map(r=><SlotCard key={r.id} r={r} all={all} shows={shows} onDone={load}/>)}</div></details>}</div>)}
