import Database from 'better-sqlite3';import {readFileSync,mkdirSync,existsSync} from 'node:fs';
if(!process.env.DB_PATH&&!existsSync('data'))mkdirSync('data',{recursive:true});
export const db=new Database(process.env.DB_PATH||'data/ict.db');db.pragma('journal_mode=WAL');db.pragma('foreign_keys=ON');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8').replace(/CREATE (TABLE|INDEX) /g,'CREATE $1 IF NOT EXISTS '));

/* Migrations for databases created before a column existed. */
const cols=(t:string)=>(db.prepare(`PRAGMA table_info(${t})`).all() as {name:string}[]).map(c=>c.name);
if(!cols('admin_users').includes('recovery_hash'))db.exec('ALTER TABLE admin_users ADD COLUMN recovery_hash TEXT');
if(!cols('media_assets').includes('thumb_path'))db.exec('ALTER TABLE media_assets ADD COLUMN thumb_path TEXT');
for(const c of ['service','budget','contact_method'])if(!cols('quotes').includes(c))db.exec(`ALTER TABLE quotes ADD COLUMN ${c} TEXT`);
