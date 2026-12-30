import Database from 'better-sqlite3';import {readFileSync,mkdirSync,existsSync} from 'node:fs';
if(!process.env.DB_PATH&&!existsSync('data'))mkdirSync('data',{recursive:true});
export const db=new Database(process.env.DB_PATH||'data/ict.db');db.pragma('journal_mode=WAL');db.pragma('foreign_keys=ON');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8').replace(/CREATE (TABLE|INDEX) /g,'CREATE $1 IF NOT EXISTS '));

/* Migrations for databases created before a column existed. */
const cols=(t:string)=>(db.prepare(`PRAGMA table_info(${t})`).all() as {name:string}[]).map(c=>c.name);
if(!cols('admin_users').includes('recovery_hash'))db.exec('ALTER TABLE admin_users ADD COLUMN recovery_hash TEXT');
if(!cols('media_assets').includes('thumb_path'))db.exec('ALTER TABLE media_assets ADD COLUMN thumb_path TEXT');
/* ---- Lot 3a (media cleaning): stored file metadata, audio kind, historical files marked clean_version=0. ---- */
const MEDIA_NEW_COLS:[string,string][]=[['bytes','INTEGER'],['width','INTEGER'],['height','INTEGER'],['duration_ms','INTEGER'],['mime','TEXT'],['sha256_stored','TEXT'],['clean_version','INTEGER NOT NULL DEFAULT 0'],['cleaned_at','TEXT']];
for(const [c,d] of MEDIA_NEW_COLS)if(!cols('media_assets').includes(c))db.exec(`ALTER TABLE media_assets ADD COLUMN ${c} ${d}`);
{const maSql=String((db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='media_assets'").get() as any)?.sql||'');
 if(!/kind\s+TEXT\s+CHECK\s*\(\s*kind\s+IN\s*\(\s*'image'\s*,\s*'video'\s*,\s*'audio'\s*\)\s*\)/i.test(maSql)){
  /* SQLite cannot alter a CHECK constraint: rebuild the table once to allow kind='audio' (rows preserved). */
  const keep=['id','kind','path','youtube_id','thumb_path','credit','source_url','licence','is_placeholder',...MEDIA_NEW_COLS.map(x=>x[0])];
  db.pragma('foreign_keys=OFF');
  try{
   db.transaction(()=>{
    db.exec("CREATE TABLE media_assets_new(id INTEGER PRIMARY KEY,kind TEXT CHECK(kind IN('image','video','audio')),path TEXT,youtube_id TEXT,thumb_path TEXT,credit TEXT,source_url TEXT,licence TEXT,is_placeholder INTEGER DEFAULT 1,bytes INTEGER,width INTEGER,height INTEGER,duration_ms INTEGER,mime TEXT,sha256_stored TEXT,clean_version INTEGER NOT NULL DEFAULT 0,cleaned_at TEXT)");
    db.exec(`INSERT INTO media_assets_new(${keep.join(',')}) SELECT ${keep.join(',')} FROM media_assets`);
    db.exec('DROP TABLE media_assets');
    db.exec('ALTER TABLE media_assets_new RENAME TO media_assets');
   })();
   const bad=db.pragma('foreign_key_check') as any[];
   if(Array.isArray(bad)&&bad.length)throw new Error('media_assets migration: foreign key check failed');
  }finally{db.pragma('foreign_keys=ON')}
 }};
for(const c of ['service','budget','contact_method'])if(!cols('quotes').includes(c))db.exec(`ALTER TABLE quotes ADD COLUMN ${c} TEXT`);
/* ---- SEO / editorial model (Dec 2026) ----
   updated_at: real last-modified date (existing rows keep their publication date); default author "Rédaction ICT.RTV"
   in the team table (published=0 so it never appears on the team page, used by the author picker and author page). */
if(!cols('items').includes('updated_at')){db.exec('ALTER TABLE items ADD COLUMN updated_at TEXT');db.exec("UPDATE items SET updated_at=date WHERE updated_at IS NULL AND date IS NOT NULL")}
try{db.exec("CREATE INDEX IF NOT EXISTS i_items_type_pub_date ON items(type,published,date)")}catch{}
const defaultAuthor='redaction-ictrtv';
db.prepare("INSERT OR IGNORE INTO items(type,slug,published,date,media_id,data) VALUES('team',?,0,NULL,NULL,?)").run(defaultAuthor,JSON.stringify({name:'Rédaction ICT.RTV',role:{fr:'',en:''},bio:{fr:'',en:''}}));
for(const r of db.prepare("SELECT id,data FROM items WHERE type='news'").all() as any[]){
 let d:any;try{d=JSON.parse(r.data)}catch{continue}
 if(!d||typeof d!=='object'||Array.isArray(d)||typeof d.author==='string'&&d.author.trim())continue;
 d.author=defaultAuthor;db.prepare('UPDATE items SET data=? WHERE id=?').run(JSON.stringify(d),r.id)}

/* ---- Lot 4 (roles, validation workflow, published snapshot, history) ---- */
const addCols=(table:string,defs:[string,string][])=>{const have=cols(table);for(const [c,d] of defs)if(!have.includes(c))db.exec(`ALTER TABLE ${table} ADD COLUMN ${c} ${d}`)};
addCols('admin_users',[['role',"TEXT NOT NULL DEFAULT 'admin'"],['display_name','TEXT']]);
addCols('media_assets',[['title','TEXT'],['alt_fr','TEXT'],['alt_en','TEXT'],['uploaded_by','INTEGER'],['created_at','TEXT']]);
addCols('contact_messages',[['handled_at','TEXT']]);
addCols('items',[['status',"TEXT NOT NULL DEFAULT 'draft'"],['live_data','TEXT'],['live_media_id','INTEGER'],['live_date','TEXT'],['live_at','TEXT'],['created_by','INTEGER'],['updated_by','INTEGER'],['submitted_at','TEXT'],['reviewed_by','INTEGER'],['reviewed_at','TEXT'],['review_comment','TEXT'],['rev','INTEGER NOT NULL DEFAULT 0']]);
db.exec("CREATE INDEX IF NOT EXISTS i_items_status ON items(status)");
/* Existing accounts are main administrators (role default 'admin'); keep only valid roles/statuses defensively. */
try{db.prepare("UPDATE admin_users SET role='admin' WHERE role IS NULL OR role NOT IN ('admin','intern')").run()}catch{}
const migrate=(version:string,fn:()=>void)=>{if(db.prepare('SELECT 1 FROM schema_migrations WHERE version=?').get(version))return;db.transaction(()=>{fn();db.prepare('INSERT INTO schema_migrations(version,applied_at) VALUES(?,?)').run(version,new Date().toISOString())})()};
migrate('l4_workflow',()=>{
 const owner=Number((db.prepare('SELECT id FROM admin_users ORDER BY id LIMIT 1').get() as any)?.id)||null,now=new Date().toISOString();
 /* Existing rows get the column default 'draft' when ALTER runs: set their real status from the published flag once. */
 db.prepare("UPDATE items SET status=CASE WHEN published=1 THEN 'published' ELSE 'draft' END").run();
 db.prepare("UPDATE items SET live_data=data,live_media_id=media_id,live_date=date,live_at=COALESCE(live_at,updated_at,date,?) WHERE published=1 AND live_at IS NULL").run(now);
 db.prepare("UPDATE items SET published=CASE WHEN live_at IS NOT NULL THEN 1 ELSE 0 END").run();
 db.prepare("UPDATE items SET created_by=COALESCE(created_by,?)").run(owner);
 db.prepare("UPDATE items SET updated_by=COALESCE(updated_by,created_by)").run();
});
/* ---- Intranet équipe (v1.5) : profils (pôle, fonction, Discord) ; les tables projets/tâches viennent de schema.sql. ---- */
addCols('admin_users',[['pole','TEXT'],['job_title','TEXT'],['discord_user_id','TEXT'],['discord_username','TEXT']]);
/* Existing media files belong to no intern (only admin can edit their metadata until reassigned). */

/* ---- Lot 2 (médiathèque unique) : dossiers, tags, usages, empreintes ---- */
addCols('media_assets',[['folder_id','INTEGER'],['sha256_original','TEXT'],['original_name','TEXT']]);
try{db.exec('CREATE INDEX IF NOT EXISTS i_media_assets_folder ON media_assets(folder_id)');db.exec('CREATE INDEX IF NOT EXISTS i_media_usages_asset ON media_usages(asset_id)')}catch{}
migrate('l2_media',()=>{
 const now=new Date().toISOString();
 const insFolder=db.prepare('INSERT OR IGNORE INTO media_folders(name,slug,page_key,event_item_id,position,created_at) VALUES(?,?,?,?,?,?)');
 const pages:[string,string][]=[['home','Accueil'],['production','Créatifs'],['services','Services médias'],['media','Média'],['about','À propos'],['news','Actualités'],['events','Événements'],['podcasts','Podcasts'],['team','Équipe'],['radio','Programmes'],['tv','Émissions'],['contact','Contact'],['quote','Devis'],['policy','Politique éditoriale'],['music','Musique'],['menu','Menu du site']];
 pages.forEach(([k,n],i)=>insFolder.run(n,'page-'+k,k,null,i,now));
 const types:[string,string][]=[['news','Articles'],['events','Événements'],['podcasts','Podcasts'],['team','Équipe'],['shows','Émissions'],['stats','Chiffres'],['radio','Programmes radio']];
 types.forEach(([k,n],i)=>insFolder.run('Type · '+n,'type-'+k,null,null,100+i,now));
 insFolder.run('Partenaires','partenaires',null,null,150,now);
 /* One folder per existing event (event_item_id); new events get theirs from the API when created. */
 for(const ev of db.prepare("SELECT id,data FROM items WHERE type='events' ORDER BY id").all() as any[]){
  let d:any={};try{d=JSON.parse(ev.data)}catch{}
  const n=String(typeof d?.title==='string'?d.title:(d?.title?.fr||d?.title?.en||('Événement '+ev.id))).slice(0,80);
  insFolder.run('Événement · '+n,'event-'+ev.id,null,ev.id,200+Number(ev.id),now);
 }
});
