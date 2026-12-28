-- SQLite (portable to MySQL/Postgres). Translatable text lives in `translations`.
CREATE TABLE admin_users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,recovery_hash TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);                       -- site name, contact, social URLs
CREATE TABLE media_assets(id INTEGER PRIMARY KEY,kind TEXT CHECK(kind IN('image','video','audio')),path TEXT,youtube_id TEXT,thumb_path TEXT,credit TEXT,source_url TEXT,licence TEXT,is_placeholder INTEGER DEFAULT 1,bytes INTEGER,width INTEGER,height INTEGER,duration_ms INTEGER,mime TEXT,sha256_stored TEXT,clean_version INTEGER NOT NULL DEFAULT 0,cleaned_at TEXT);
CREATE TABLE media_slots(slot_id TEXT PRIMARY KEY,page TEXT,aspect TEXT,asset_id INTEGER REFERENCES media_assets(id));
CREATE TABLE translations(entity TEXT,entity_id INTEGER,field TEXT,lang TEXT CHECK(lang IN('en','fr')),value TEXT,PRIMARY KEY(entity,entity_id,field,lang));
CREATE TABLE shows(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,accent TEXT,image_id INTEGER,video_id INTEGER,position INTEGER,published INTEGER DEFAULT 0);
CREATE TABLE events(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,starts_at TEXT,location TEXT,image_id INTEGER,flyer_id INTEGER,link_url TEXT,published INTEGER DEFAULT 0);
CREATE TABLE news(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,category TEXT,image_id INTEGER,published_at TEXT,published INTEGER DEFAULT 0,is_demo INTEGER DEFAULT 0);
CREATE TABLE podcasts(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,category TEXT,video_id INTEGER,published_at TEXT,published INTEGER DEFAULT 0);
CREATE TABLE team_members(id INTEGER PRIMARY KEY,photo_id INTEGER,link_url TEXT,position INTEGER,published INTEGER DEFAULT 0);
CREATE TABLE service_categories(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,image_id INTEGER,position INTEGER);
CREATE TABLE service_packages(id INTEGER PRIMARY KEY,category_id INTEGER REFERENCES service_categories(id),code TEXT,price_fcfa INTEGER,negotiable INTEGER DEFAULT 0,position INTEGER);
CREATE TABLE quotes(id INTEGER PRIMARY KEY,full_name TEXT,phone TEXT,email TEXT,event_type TEXT,event_date TEXT,location TEXT,services TEXT,message TEXT,service TEXT,budget TEXT,contact_method TEXT,status TEXT DEFAULT 'pending' CHECK(status IN('pending','reviewed','completed')),idem_key TEXT UNIQUE,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE contact_messages(id INTEGER PRIMARY KEY,name TEXT,email TEXT,subject TEXT,message TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE music_future(id INTEGER PRIMARY KEY,active INTEGER DEFAULT 0,payload TEXT);  -- inactive, reserved
CREATE INDEX i_trans ON translations(entity,entity_id);CREATE INDEX i_quotes ON quotes(status,created_at);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id INTEGER REFERENCES admin_users(id) ON DELETE CASCADE,expires_at INTEGER);
-- Generic bilingual content (news, events, podcasts, team, shows): data JSON = {field:{en,fr}|string}. Typed tables above stay for later normalisation.
CREATE TABLE items(id INTEGER PRIMARY KEY,type TEXT NOT NULL,slug TEXT NOT NULL,published INTEGER DEFAULT 0,date TEXT,media_id INTEGER REFERENCES media_assets(id),data TEXT NOT NULL,updated_at TEXT,UNIQUE(type,slug));
CREATE INDEX i_items_type_pub_date ON items(type,published,date);
