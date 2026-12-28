import Database from 'better-sqlite3';import {readFileSync,mkdirSync,existsSync} from 'node:fs';
if(!process.env.DB_PATH&&!existsSync('data'))mkdirSync('data',{recursive:true});
export const db=new Database(process.env.DB_PATH||'data/ict.db');db.pragma('journal_mode=WAL');db.pragma('foreign_keys=ON');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8').replace(/CREATE (TABLE|INDEX) /g,'CREATE $1 IF NOT EXISTS '));

/* Migrations for databases created before a column existed. */
const cols=(t:string)=>(db.prepare(`PRAGMA table_info(${t})`).all() as {name:string}[]).map(c=>c.name);
if(!cols('admin_users').includes('recovery_hash'))db.exec('ALTER TABLE admin_users ADD COLUMN recovery_hash TEXT');
if(!cols('media_assets').includes('thumb_path'))db.exec('ALTER TABLE media_assets ADD COLUMN thumb_path TEXT');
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
