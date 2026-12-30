-- SQLite (portable to MySQL/Postgres). Translatable text lives in `translations`.
CREATE TABLE admin_users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,recovery_hash TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,role TEXT NOT NULL DEFAULT 'admin' CHECK(role IN ('admin','intern')),display_name TEXT,pole TEXT,job_title TEXT,discord_user_id TEXT,discord_username TEXT);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);                       -- site name, contact, social URLs
CREATE TABLE media_assets(id INTEGER PRIMARY KEY,kind TEXT CHECK(kind IN('image','video','audio')),path TEXT,youtube_id TEXT,thumb_path TEXT,credit TEXT,source_url TEXT,licence TEXT,is_placeholder INTEGER DEFAULT 1,bytes INTEGER,width INTEGER,height INTEGER,duration_ms INTEGER,mime TEXT,sha256_stored TEXT,clean_version INTEGER NOT NULL DEFAULT 0,cleaned_at TEXT,title TEXT,alt_fr TEXT,alt_en TEXT,uploaded_by INTEGER,created_at TEXT,folder_id INTEGER,sha256_original TEXT,original_name TEXT);
CREATE TABLE media_slots(slot_id TEXT PRIMARY KEY,page TEXT,aspect TEXT,asset_id INTEGER REFERENCES media_assets(id));
CREATE TABLE media_folders(id INTEGER PRIMARY KEY,name TEXT NOT NULL,slug TEXT UNIQUE NOT NULL,page_key TEXT,event_item_id INTEGER,position INTEGER DEFAULT 0,created_at TEXT);
CREATE TABLE media_tags(id INTEGER PRIMARY KEY,name TEXT NOT NULL,slug TEXT UNIQUE NOT NULL);
CREATE TABLE media_asset_tags(asset_id INTEGER NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,tag_id INTEGER NOT NULL REFERENCES media_tags(id) ON DELETE CASCADE,PRIMARY KEY(asset_id,tag_id));
CREATE TABLE media_usages(asset_id INTEGER NOT NULL,ref_type TEXT NOT NULL,ref_id INTEGER,ref_key TEXT NOT NULL DEFAULT '',ref_field TEXT NOT NULL DEFAULT '',label TEXT,url TEXT,updated_at TEXT,PRIMARY KEY(asset_id,ref_type,ref_key,ref_field));
CREATE TABLE translations(entity TEXT,entity_id INTEGER,field TEXT,lang TEXT CHECK(lang IN('en','fr')),value TEXT,PRIMARY KEY(entity,entity_id,field,lang));
CREATE TABLE shows(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,accent TEXT,image_id INTEGER,video_id INTEGER,position INTEGER,published INTEGER DEFAULT 0);
CREATE TABLE events(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,starts_at TEXT,location TEXT,image_id INTEGER,flyer_id INTEGER,link_url TEXT,published INTEGER DEFAULT 0);
CREATE TABLE news(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,category TEXT,image_id INTEGER,published_at TEXT,published INTEGER DEFAULT 0,is_demo INTEGER DEFAULT 0);
CREATE TABLE podcasts(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,category TEXT,video_id INTEGER,published_at TEXT,published INTEGER DEFAULT 0);
CREATE TABLE team_members(id INTEGER PRIMARY KEY,photo_id INTEGER,link_url TEXT,position INTEGER,published INTEGER DEFAULT 0);
CREATE TABLE service_categories(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,image_id INTEGER,position INTEGER);
CREATE TABLE service_packages(id INTEGER PRIMARY KEY,category_id INTEGER REFERENCES service_categories(id),code TEXT,price_fcfa INTEGER,negotiable INTEGER DEFAULT 0,position INTEGER);
CREATE TABLE quotes(id INTEGER PRIMARY KEY,full_name TEXT,phone TEXT,email TEXT,event_type TEXT,event_date TEXT,location TEXT,services TEXT,message TEXT,service TEXT,budget TEXT,contact_method TEXT,status TEXT DEFAULT 'pending' CHECK(status IN('pending','reviewed','completed')),idem_key TEXT UNIQUE,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE contact_messages(id INTEGER PRIMARY KEY,name TEXT,email TEXT,subject TEXT,message TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,handled_at TEXT);
CREATE TABLE music_future(id INTEGER PRIMARY KEY,active INTEGER DEFAULT 0,payload TEXT);  -- inactive, reserved
CREATE INDEX i_trans ON translations(entity,entity_id);CREATE INDEX i_quotes ON quotes(status,created_at);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id INTEGER REFERENCES admin_users(id) ON DELETE CASCADE,expires_at INTEGER);
-- Generic bilingual content (news, events, podcasts, team, shows): data JSON = {field:{en,fr}|string}. Typed tables above stay for later normalisation.
CREATE TABLE items(id INTEGER PRIMARY KEY,type TEXT NOT NULL,slug TEXT NOT NULL,published INTEGER DEFAULT 0,date TEXT,media_id INTEGER REFERENCES media_assets(id),data TEXT NOT NULL,updated_at TEXT,status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending','changes','published')),live_data TEXT,live_media_id INTEGER,live_date TEXT,live_at TEXT,created_by INTEGER,updated_by INTEGER,submitted_at TEXT,reviewed_by INTEGER,reviewed_at TEXT,review_comment TEXT,rev INTEGER NOT NULL DEFAULT 0,UNIQUE(type,slug));
CREATE INDEX i_items_type_pub_date ON items(type,published,date);
CREATE TABLE item_history(id INTEGER PRIMARY KEY,item_id INTEGER NOT NULL,user_id INTEGER,action TEXT NOT NULL,from_status TEXT,to_status TEXT,comment TEXT,created_at TEXT NOT NULL);
CREATE INDEX i_item_history_item ON item_history(item_id,created_at);
CREATE TABLE activity_log(id INTEGER PRIMARY KEY,user_id INTEGER,user_email TEXT,action TEXT NOT NULL,entity_type TEXT,entity_id INTEGER,label TEXT,details TEXT,created_at TEXT NOT NULL);
CREATE INDEX i_activity_created ON activity_log(created_at);
CREATE TABLE schema_migrations(version TEXT PRIMARY KEY,applied_at TEXT NOT NULL);
-- Public article view counters (used by « Les plus lus » on the Actualités page; never stored in items.data).
CREATE TABLE news_views(item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,views INTEGER NOT NULL DEFAULT 0,updated_at TEXT);
-- Intranet équipe (v1.5): projets, productions et tâches. Les comptes restent admin_users (admin = Direction, intern = membre).
CREATE TABLE projects(id INTEGER PRIMARY KEY,name TEXT NOT NULL,slug TEXT UNIQUE NOT NULL,client TEXT,category TEXT NOT NULL DEFAULT 'autre' CHECK(category IN ('redaction','video','design','communication','autre')),description TEXT,status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','archived')),owner_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,due_date TEXT,drive_url TEXT,discord_thread_id TEXT,created_by INTEGER,archived_at TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX i_projects_status ON projects(status);
CREATE TABLE tasks(id INTEGER PRIMARY KEY,project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,title TEXT NOT NULL,description TEXT,category TEXT NOT NULL DEFAULT 'autre' CHECK(category IN ('redaction','video','design','communication','autre')),status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','doing','review','done')),priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),assignee_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,due_date TEXT,position INTEGER NOT NULL DEFAULT 0,labels TEXT,drive_url TEXT,created_by INTEGER,completed_at TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX i_tasks_project ON tasks(project_id);
CREATE INDEX i_tasks_status ON tasks(status);
CREATE INDEX i_tasks_assignee ON tasks(assignee_id);
CREATE TABLE task_comments(id INTEGER PRIMARY KEY,task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,user_id INTEGER,body TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX i_task_comments_task ON task_comments(task_id,created_at);
CREATE TABLE task_checklist(id INTEGER PRIMARY KEY,task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,title TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0,position INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE INDEX i_task_checklist_task ON task_checklist(task_id,position);
-- Intranet équipe (v1.6, lot 3): présence façon GitHub (une ligne = une contribution réelle, jour local Africa/Douala) et activités déclarées hors ligne.
CREATE TABLE contributions(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,type TEXT NOT NULL,source TEXT NOT NULL DEFAULT 'auto' CHECK(source IN ('auto','declare')),ref_type TEXT NOT NULL,ref_id INTEGER NOT NULL DEFAULT 0,weight INTEGER NOT NULL DEFAULT 1,day TEXT NOT NULL,label TEXT,created_at TEXT NOT NULL,UNIQUE(user_id,type,ref_type,ref_id,day));
CREATE INDEX i_contributions_day ON contributions(day);
CREATE INDEX i_contributions_user_day ON contributions(user_id,day);
CREATE TABLE declared_activities(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,type TEXT NOT NULL CHECK(type IN ('enquete','interview','tournage','montage','graphisme','recherche','reunion','autre')),label TEXT NOT NULL,project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,note TEXT,day TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX i_declared_user_day ON declared_activities(user_id,day);
