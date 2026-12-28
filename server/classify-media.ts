/* ICT.RTV — classement des fichiers existants dans les dossiers de la médiathèque (lot 2).
   Usage : npm run media:classify            (--dry-run par défaut : rapport seulement)
           npm run media:classify -- --apply (applique le dossier proposé, sans toucher aux chemins ni aux liens)
   Proposition idempotente : un emplacement → dossier de sa page ; un contenu → dossier de son type ; un partenaire →
   dossier Partenaires ; un fichier non référencé reste « Non classés » (folder_id NULL). Seuls les fichiers dont
   folder_id est vide sont traités. */
import {db} from './db';

const apply=process.argv.includes('--apply');
const folders=db.prepare('SELECT * FROM media_folders').all() as any[];
const bySlug=new Map(folders.map(f=>[f.slug,f])),byPage=new Map(folders.filter(f=>f.page_key).map(f=>[f.page_key,f]));
const typeSlug:Record<string,string>={news:'type-news',events:'type-events',podcasts:'type-podcasts',team:'type-team',shows:'type-shows',stats:'type-stats',radio:'type-radio'};
const assets=db.prepare('SELECT id,path,kind,folder_id FROM media_assets WHERE kind=\'image\' AND folder_id IS NULL ORDER BY id').all() as any[];
type Plan={id:number;path:string;folder:any|null;reason:string};
const plans:Plan[]=[];
for(const a of assets){
 let folder:any=null,reason='Non classé (aucun usage)';
 const base=String(a.path||'').split('/').pop()||'';
 const slot=db.prepare('SELECT slot_id,page FROM media_slots WHERE asset_id=? LIMIT 1').get(a.id) as any;
 if(slot){const page=slot.page==='split'?'home':slot.page;folder=byPage.get(page)||null;reason='Emplacement · '+slot.slot_id}
 if(!folder){
  const it=db.prepare("SELECT type FROM items WHERE media_id=? OR live_media_id=? OR data LIKE ? OR live_data LIKE ? OR data LIKE ? OR live_data LIKE ? LIMIT 1").get(a.id,a.id,`%/uploads/${base}%`,`%/uploads/${base}%`,`%"data-media-id":${a.id}%`,`%"data-media-id":${a.id}%`) as any;
  if(it){folder=bySlug.get(typeSlug[it.type]||'')||null;reason='Contenu · '+it.type}
 }
 if(!folder){
  try{const p=db.prepare("SELECT value FROM settings WHERE key='partners'").get() as any;const arr=p?.value?JSON.parse(p.value):[];if(Array.isArray(arr)&&arr.some((x:any)=>Number(x?.mediaId)===a.id)){folder=bySlug.get('partenaires')||null;reason='Partenaire'}}catch{}
 }
 if(!folder){
  const other=db.prepare("SELECT key FROM settings WHERE key<>'partners' AND value LIKE ? LIMIT 1").get(`%/uploads/${base}%`) as any;if(other){reason='Réglage · '+other.key+' (sans dossier)'}
 }
 plans.push({id:a.id,path:a.path,folder,reason});
}
console.log(`${apply?'APPLICATION':'DRY-RUN (aucune modification)'} — ${plans.length} fichier(s) sans dossier`);
for(const p of plans)console.log(`  #${String(p.id).padStart(3)} ${p.path} → ${p.folder?p.folder.name:'Non classés'} (${p.reason})`);
const toApply=plans.filter(p=>p.folder);
console.log(`\nRésumé : ${plans.length} fichier(s) examiné(s), ${toApply.length} classable(s), ${plans.length-toApply.length} laissé(s) non classé(s), ${new Set(toApply.map(p=>p.folder.id)).size} dossier(s) cible(s).`);
if(apply){
 const up=db.prepare('UPDATE media_assets SET folder_id=? WHERE id=? AND folder_id IS NULL');
 db.transaction(()=>{for(const p of toApply)up.run(p.folder.id,p.id)})();
 console.log(`Appliqué : ${toApply.length} fichier(s) classé(s). Chemins, miniatures et liens inchangés.`);
}
