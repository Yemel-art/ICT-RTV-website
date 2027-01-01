import Fastify from 'fastify';import cookie from '@fastify/cookie';import rate from '@fastify/rate-limit';
import multipart from '@fastify/multipart';import fstatic from '@fastify/static';import {readFileSync,statSync,existsSync} from 'node:fs';import {resolve as rp,join} from 'node:path';import {pathToFileURL} from 'node:url';import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
import {randomBytes,createHash} from 'node:crypto';import {db} from './db';import {verify,hash,newKey,normKey} from './auth';import {fileDim} from './img';import {UP,MAX_UPLOAD_MB,UploadError,processUpload,receiveUploadPart,removeTemp,sizeMessage,imageSrcset} from './media';import {resolve,PAGES,path as pagePath} from '../src/i18n/routes';import type {Boot} from '../src/boot';
import {DEFAULT_AUTHOR,getAuthor,authorForItem,authorHasArticles,cleanSources,cleanTags,readingMinutes,readPolicy,policyFor,newsImageIssue,hasTranslation} from './editorial';
import {ytId} from '../src/yt';
import {sanitizeNewsBodies} from '../src/lib/sanitize';
import {userOf,userById,displayName,isAdmin,requireAdmin,canViewItem,canEditItem,canSubmitItem,canDeleteItem,canHistoryItem,logActivity,logHistory,itemHistory,otherAdmins,nowIso,type User} from './authz';
import {validateItemForPublish} from './workflow';import {sendNotification,sendTestEmail} from './notify';
import {registerTeam} from './team';
import {registerPresence,addContribution,presenceOverview} from './presence';
import {buildProdContent,prodOverridesFrom} from '../src/data/prodContent';
/* TRUST_PROXY: number of reverse proxies in front of the app (e.g. 1 for Nginx/Caddy on the same machine, true for a
   single trusted platform proxy). Without it req.ip is the proxy's address and rate limits would hit every visitor at once. */
const tp=process.env.TRUST_PROXY;
const app=Fastify({logger:true,bodyLimit:100_000,trustProxy:tp==='true'?true:tp&&/^\d+$/.test(tp)&&Number(tp)>0?Number(tp):false}),secureCookie=process.env.COOKIE_SECURE==='true';
/* Preview deployments (env PREVIEW_NOINDEX=1) are never indexed: robots.txt, meta robots and X-Robots-Tag on every response. */
const NOINDEX=process.env.PREVIEW_NOINDEX==='1'||process.env.NOINDEX==='1';
/* GA4 is loaded only after explicit consent and only when a valid measurement ID is provided by the environment. */
const GA_RAW=String(process.env.GA4_MEASUREMENT_ID||'').trim(),GA_ID=/^G-[A-Z0-9]{4,20}$/i.test(GA_RAW)?GA_RAW:'';
/* Tolerate an empty JSON body (e.g. logout sent with a JSON content-type); invalid JSON is still a 400. */
app.addContentTypeParser('application/json',{parseAs:'string'},(_r,body,done)=>{try{done(null,body?JSON.parse(body as string):{})}catch(e){(e as any).statusCode=400;done(e as Error,undefined)}});
await app.register(cookie);await app.register(rate,{global:false});
/* Security headers on every response (pages, API, uploads). HSTS is only sent once HTTPS is in use (COOKIE_SECURE=true)
   or when the request itself is HTTPS (direct TLS), so local HTTP development keeps working. */
/* Google AdSense (head tag in index.html on every page): its script, ad frames and measurement calls need Google ad
   hosts in the CSP. GA4 hosts are only added when a measurement ID is configured. */
const ADS_SCRIPT=" https://*.googlesyndication.com https://*.doubleclick.net https://*.googleadservices.com https://*.googletagservices.com https://*.adtrafficquality.google https://www.google.com https://www.gstatic.com https://adservice.google.com https://fundingchoicesmessages.google.com";
const ADS_CONNECT=" https://*.googlesyndication.com https://*.doubleclick.net https://*.googleadservices.com https://*.googletagservices.com https://*.adtrafficquality.google https://*.google.com https://*.gstatic.com";
const ADS_FRAME=" https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://*.googleadservices.com";
const CSP="default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'"+ADS_SCRIPT+(GA_ID?" https://www.googletagmanager.com":"")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'"+ADS_CONNECT+(GA_ID?" https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com":"")+"; frame-src"+ADS_FRAME+" https://www.youtube-nocookie.com";
/* Server-rendered pages are cached in memory (below) until the admin changes content (dataVer) or the short TTL
   expires (date-based lists such as upcoming events move on without a content edit); static files keep their
   precompressed .br/.gz copies. */
type PageEntry={html:string;etag:string;br:Buffer;gz:Buffer;at:number;expiresAt:number};
const pageCache=new Map<string,PageEntry>();let dataVer=0;const PAGE_CACHE_MAX=80,PAGE_CACHE_TTL=5*60_000;
app.addHook('onSend',async(req,reply,payload)=>{
 reply.headers({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Cross-Origin-Opener-Policy':'same-origin','Content-Security-Policy':CSP});
 if(NOINDEX)reply.header('X-Robots-Tag','noindex, nofollow, noarchive');
 else if(req.url.startsWith('/admin')||req.url.startsWith('/api/'))reply.header('X-Robots-Tag','noindex, nofollow');
 if(secureCookie||req.protocol==='https')reply.header('Strict-Transport-Security','max-age=31536000; includeSubDomains');
 /* On-the-fly brotli/gzip for dynamic responses (HTML, API JSON, XML) when the browser accepts it; pages and
    static assets already compressed are skipped (Content-Encoding set). */
 if(!reply.getHeader('content-encoding')&&(typeof payload==='string'||Buffer.isBuffer(payload))){
  const ct=String(reply.getHeader('content-type')||''),ae=String(req.headers['accept-encoding']||'');
  if(/^(application\/(json|xml|ld\+json)|text\/)/i.test(ct)&&(/\bbr\b/.test(ae)||/\bgzip\b/.test(ae))){
   const buf=typeof payload==='string'?Buffer.from(payload):payload;
   if(buf.length>=1024){
    const enc=/\bbr\b/.test(ae)?'br':'gzip';
    reply.header('Content-Encoding',enc).header('Vary','Accept-Encoding').removeHeader('content-length');
    return enc==='br'?brotliCompressSync(buf,{params:{[constants.BROTLI_PARAM_QUALITY]:4}}):gzipSync(buf,{level:6});
   }
  }
 }
 return payload;});
/* One canonical host in Google: www.<site> is permanently redirected (301) to SITE_URL (apex domain). */
const CANON_SITE=(()=>{const s=String(process.env.SITE_URL||'').replace(/\/$/,'');try{return new URL(s).hostname.startsWith('www.')?'':s}catch{return ''}})();
const CANON_HOST=(()=>{try{return new URL(CANON_SITE).hostname.toLowerCase()}catch{return ''}})();
app.addHook('onRequest',async(req,reply)=>{
 if(!CANON_HOST||(req.method!=='GET'&&req.method!=='HEAD'))return;
 const u=String(req.raw.url||req.url||'').split('?')[0];
 /* The raw Vite shell (/index.html) must never be served as a duplicate page: send it to the language home. */
 if(u==='/index.html'||u==='/index.htm')return reply.redirect('/'+(String(req.headers['accept-language']||'').toLowerCase().startsWith('fr')?'fr':'en'),301);
 const host=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim().toLowerCase().replace(/:\d+$/,'');
 if(host==='www.'+CANON_HOST)return reply.redirect(CANON_SITE+(req.raw.url||req.url),301);
});
const S=(v:unknown,max=500)=>String(v??'').trim().slice(0,max),mailOk=(s:string)=>/^\S+@\S+\.\S+$/.test(s);
const lim=(max:number)=>({config:{rateLimit:{max,timeWindow:'1 minute'}}}),H=(t:string)=>createHash('sha256').update(t).digest('hex');
/* Normalised pathname (query removed, dot-segments resolved) used for access checks so that e.g.
   /api/admin/login/../settings cannot slip past the admin guard. */
const pathname=(url:string)=>{try{return new URL(url,'http://x').pathname}catch{return url.split('?')[0]}};
/* Expired sessions are removed at start-up and every hour (keeps the sessions table small). */
const purge=()=>{try{db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now())}catch{}};purge();setInterval(purge,3600_000).unref();
/* A real scrypt hash checked when the account does not exist, so a wrong e-mail takes as long as a wrong password
   (no account enumeration by response time). */
const DUMMY=hash('ict-rtv-timing-guard');
/* New quote/contact submissions: notify by e-mail (SMTP) and/or WhatsApp (CallMeBot) asynchronously.
   Configuration: SMTP_HOST/SMTP_PORT/SMTP_SECURE/SMTP_USER/SMTP_PASS, NOTIFY_TO or the notify_email setting;
   optional CALLMEBOT_PHONE/CALLMEBOT_APIKEY. Never blocks or fails the visitor's request. */
const notify=(kind:'quote'|'contact',id:number|bigint)=>{
 app.log.info({kind,id},'new submission');
 sendNotification(kind,Number(id)).then(r=>{
  if(r.skipped)app.log.info({kind,id,reason:r.error},'notification skipped');
  else if(!r.ok)app.log.error({kind,id,error:r.error},'notification failed');
  else app.log.info({kind,id},'notification sent');
 }).catch(err=>app.log.error({err,kind,id},'notification failed'));
};
app.addHook('preHandler',async(req,reply)=>{
 const p=pathname(req.url);
 if(!p.startsWith('/api/admin/')||p==='/api/admin/login'||p==='/api/admin/recover')return;
 const t=req.cookies.sid,ok=t&&db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').get(H(t),Date.now()) as {user_id:number}|undefined;
 if(!ok)return reply.code(401).send({error:'unauthorized'});(req as any).uid=ok.user_id;
 if(req.method!=='GET'&&req.headers['x-requested-with']!=='ict-admin')return reply.code(403).send({error:'csrf'});
 /* Any content change made in the admin drops the cached server-rendered pages. */
 if(req.method!=='GET'&&req.method!=='HEAD'){dataVer++;pageCache.clear()}});
app.post('/api/quotes',lim(10),async(req,reply)=>{const b=(req.body??{}) as any,key=S(req.headers['idempotency-key'],80);
 /* New studio requests: name, email, phone, service, description, budget, preferred contact method. Event coverage also
    sends eventType/eventDate/location (and keeps the legacy services list); legacy event-only requests stay accepted. */
 const q={n:S(b.fullName,120),p:S(b.phone,40),e:S(b.email,160),t:S(b.eventType,40),d:S(b.eventDate,20),l:S(b.location,200),m:S(b.message,2000),s:Array.isArray(b.services)?b.services.map((x:unknown)=>S(x,120)).slice(0,10):[],sv:S(b.service,120),bd:S(b.budget,80),cm:S(b.contactMethod,20)};
 /* E-mail is required for studio requests; older event-only requests (services list, no service field) stay valid without it. */
 if(!q.n||!q.p||((!q.e||!mailOk(q.e))&&(q.sv||!q.s.length))||(q.e&&!mailOk(q.e))||!(q.sv||q.s.length)||(q.cm&&!['email','phone','whatsapp'].includes(q.cm))||(q.t&&(!/^\d{4}-\d{2}-\d{2}$/.test(q.d)||!q.l)))return reply.code(400).send({error:'invalid'});
 const r=db.prepare('INSERT OR IGNORE INTO quotes(full_name,phone,email,event_type,event_date,location,services,message,service,budget,contact_method,idem_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(q.n,q.p,q.e,q.t,q.d,q.l,JSON.stringify(q.s),q.m,q.sv,q.bd,q.cm||null,key||null);
 if(r.changes)notify('quote',r.lastInsertRowid);return {ok:true,duplicate:!r.changes}});
app.post('/api/contact',lim(10),async(req,reply)=>{const b=(req.body??{}) as any,c={n:S(b.name,120),e:S(b.email,160),s:S(b.subject,200),m:S(b.message,4000)};
 if(!c.n||!mailOk(c.e)||!c.s||!c.m)return reply.code(400).send({error:'invalid'});
 const r=db.prepare('INSERT INTO contact_messages(name,email,subject,message) VALUES(?,?,?,?)').run(c.n,c.e,c.s,c.m);notify('contact',r.lastInsertRowid);return {ok:true}});
app.post('/api/admin/login',lim(5),async(req,reply)=>{const b=(req.body??{}) as any,pw=S(b.password,200);
 const u=db.prepare('SELECT * FROM admin_users WHERE email=?').get(S(b.email,160).toLowerCase()) as any;
 if(!u){verify(pw,DUMMY);return reply.code(401).send({error:'invalid'})}
 if(!verify(pw,u.password_hash))return reply.code(401).send({error:'invalid'});
 purge();const t=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(H(t),u.id,Date.now()+8*3600e3);
 reply.setCookie('sid',t,{httpOnly:true,sameSite:'strict',secure:secureCookie,path:'/',maxAge:8*3600});return {ok:true}});
app.post('/api/admin/logout',async(req,reply)=>{if(req.cookies.sid)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(H(req.cookies.sid));reply.clearCookie('sid',{path:'/'});return {ok:true}});
/* Current account: {id,email,displayName,role} (the admin UI builds its navigation and actions from the role). */
app.get('/api/admin/me',async(req)=>{const u=userOf(req)!;return {ok:true,id:u.id,email:u.email,displayName:displayName(u),role:u.role}});
/* ---- Account (Mon compte): password, e-mail, recovery key, other admins, other devices. No e-mail or outside service is used. ---- */
const me=(req:any)=>db.prepare('SELECT * FROM admin_users WHERE id=?').get(req.uid) as any;
const pwOk=(p:string)=>p.length>=10&&p.length<=200;
/* Forgotten password: e-mail + recovery key + new password. The key works once; a new one is returned to note down. */
app.post('/api/admin/recover',lim(5),async(req,reply)=>{const b=(req.body??{}) as any,pw=S(b.password,200);
 const u=db.prepare('SELECT * FROM admin_users WHERE email=?').get(S(b.email,160).toLowerCase()) as any,k=normKey(S(b.key,80));
 const valid=!!(u&&u.recovery_hash&&k);
 if(!valid)verify(k||'x',DUMMY);
 if(!valid||!verify(k,u.recovery_hash))return reply.code(401).send({error:'invalid'});
 if(!pwOk(pw))return reply.code(400).send({error:'password'});
 const nk=newKey();db.prepare('UPDATE admin_users SET password_hash=?,recovery_hash=? WHERE id=?').run(hash(pw),hash(normKey(nk)),u.id);
 db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);return {ok:true,key:nk}});
app.get('/api/admin/account',async(req)=>{const u=me(req),admin=u.role==='admin';
 return {id:u.id,email:u.email,role:admin?'admin':'intern',displayName:displayName(u),hasKey:!!u.recovery_hash,sessions:(db.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id=? AND expires_at>?').get(u.id,Date.now()) as any).n,
  ...(admin?{admins:db.prepare('SELECT id,email,role,display_name,created_at FROM admin_users ORDER BY id').all()}:{})}});
/* Every change to the account asks for the current password again. */
const recheck=(req:any,reply:any)=>{const u=me(req);if(!verify(S(req.body?.current,200),u.password_hash)){reply.code(403).send({error:'current'});return null}return u};
app.put('/api/admin/account/password',lim(10),async(req,reply)=>{const u=recheck(req,reply);if(!u)return;const pw=S((req.body as any)?.password,200);
 if(!pwOk(pw))return reply.code(400).send({error:'password'});
 db.prepare('UPDATE admin_users SET password_hash=? WHERE id=?').run(hash(pw),u.id);
 db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(u.id,H(req.cookies.sid!));return {ok:true}});
app.put('/api/admin/account/email',lim(10),async(req,reply)=>{const u=recheck(req,reply);if(!u)return;const e=S((req.body as any)?.email,160).toLowerCase();
 if(!mailOk(e))return reply.code(400).send({error:'email'});
 if(db.prepare('SELECT 1 FROM admin_users WHERE email=? AND id<>?').get(e,u.id))return reply.code(409).send({error:'taken'});
 db.prepare('UPDATE admin_users SET email=? WHERE id=?').run(e,u.id);return {ok:true,email:e}});
app.post('/api/admin/account/key',lim(10),async(req,reply)=>{const u=recheck(req,reply);if(!u)return;const nk=newKey();
 db.prepare('UPDATE admin_users SET recovery_hash=? WHERE id=?').run(hash(normKey(nk)),u.id);return {ok:true,key:nk}});
app.post('/api/admin/account/logout-others',async(req)=>{const u=me(req);
 db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(u.id,H(req.cookies.sid!));return {ok:true}});
/* Account management is reserved to the main administrator; the last main administrator is protected. */
app.get('/api/admin/admins',async(req,reply)=>{if(!requireAdmin(req,reply))return;return db.prepare('SELECT id,email,role,display_name,created_at FROM admin_users ORDER BY id').all()});
app.post('/api/admin/admins',lim(10),async(req,reply)=>{if(!requireAdmin(req,reply))return;if(!recheck(req,reply))return;const b=req.body as any,e=S(b?.email,160).toLowerCase(),pw=S(b?.password,200),role=b?.role==='intern'?'intern':'admin',dn=S(b?.displayName,80)||null;
 if(!mailOk(e))return reply.code(400).send({error:'email'});if(!pwOk(pw))return reply.code(400).send({error:'password'});
 if(db.prepare('SELECT 1 FROM admin_users WHERE email=?').get(e))return reply.code(409).send({error:'taken'});
 const nk=newKey();const r=db.prepare('INSERT INTO admin_users(email,password_hash,recovery_hash,role,display_name) VALUES(?,?,?,?,?)').run(e,hash(pw),hash(normKey(nk)),role,dn);
 logActivity(userOf(req),'account.created','admin_user',Number(r.lastInsertRowid),e,{role});return {ok:true,key:nk,id:Number(r.lastInsertRowid),role}});
app.patch('/api/admin/admins/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const id=Number((req.params as any).id),b=(req.body??{}) as any,t=me({uid:id});if(!t)return reply.code(404).send({error:'notfound'});
 const role=b.role==='intern'?'intern':b.role==='admin'?'admin':null;if(!role)return reply.code(400).send({error:'role'});
 if(t.role==='admin'&&role!=='admin'&&otherAdmins(id)===0)return reply.code(409).send({error:'last_admin'});
 const dn='displayName' in b?(S(b.displayName,80)||null):t.display_name;
 db.prepare('UPDATE admin_users SET role=?,display_name=? WHERE id=?').run(role,dn,id);
 logActivity(userOf(req),'account.updated','admin_user',id,t.email,{role});return {ok:true,id,role,displayName:dn}});
app.delete('/api/admin/admins/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const u=me(req),id=Number((req.params as any).id),t=me({uid:id});if(!t)return reply.code(404).send({error:'notfound'});
 if(id===u.id)return reply.code(400).send({error:'self'});if(t.role==='admin'&&otherAdmins(id)===0)return reply.code(409).send({error:'last_admin'});
 const ok=db.prepare('DELETE FROM admin_users WHERE id=?').run(id).changes===1;logActivity(userOf(req),'account.deleted','admin_user',id,t.email,null);return {ok}});

/* ---- Espace équipe (v1.5) : annuaire/pôles, projets & productions, tâches (Kanban/liste). ---- */
registerTeam(app);
/* ---- Présence, activités déclarées et rapports (v1.6, lot 3). ---- */
registerPresence(app);
/* Quotes and contact messages: main administrator only. */
app.get('/api/admin/quotes',async(req,reply)=>{if(!requireAdmin(req,reply))return;return (db.prepare('SELECT * FROM quotes ORDER BY created_at DESC,id DESC').all() as any[]).map(r=>({...r,services:JSON.parse(r.services)}))});
app.patch('/api/admin/quotes/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const st=S((req.body as any)?.status,20);
 if(!['pending','reviewed','completed'].includes(st))return reply.code(400).send({error:'invalid'});
 const ok=db.prepare('UPDATE quotes SET status=? WHERE id=?').run(st,(req.params as any).id).changes===1;if(ok)logActivity(userOf(req),'quote.updated','quote',Number((req.params as any).id),null,{status:st});return {ok}});
app.delete('/api/admin/quotes/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const ok=db.prepare('DELETE FROM quotes WHERE id=?').run((req.params as any).id).changes===1;if(ok)logActivity(userOf(req),'quote.deleted','quote',Number((req.params as any).id),null,null);return {ok}});
app.get('/api/admin/messages',async(req,reply)=>{if(!requireAdmin(req,reply))return;return db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC,id DESC').all()});
app.patch('/api/admin/messages/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const b=(req.body??{}) as any,id=Number((req.params as any).id),handled=!!b.handled;
 const ok=db.prepare('UPDATE contact_messages SET handled_at=? WHERE id=?').run(handled?nowIso():null,id).changes===1;if(ok)logActivity(userOf(req),handled?'message.handled':'message.reopened','contact_message',id,null,null);return {ok}});
app.delete('/api/admin/messages/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const id=Number((req.params as any).id),ok=db.prepare('DELETE FROM contact_messages WHERE id=?').run(id).changes===1;if(ok)logActivity(userOf(req),'message.deleted','contact_message',id,null,null);return {ok}});

const DIST=rp('dist');
/* Pixel dimensions of an image URL (uploads or public/dist files), for srcset/preload/width-height. */
const imgDims=(u:string|null)=>{if(!u)return null;const f=u.startsWith('/uploads/')?join(UP,u.slice(9)):join(DIST,u);const d=fileDim(f);return d?{w:d.w,h:d.h}:null};
await app.register(multipart,{limits:{fileSize:MAX_UPLOAD_MB*1048576,files:2}});
/* Uploaded files always get a new random name on upload, so their content never changes under a given URL:
   they can be cached for a year. Unhashed public files (brand, placeholders) keep a short cache.
   Only cleaned files (server/media.ts) are ever written here; originals stay in a private temp folder. */
await app.register(fstatic,{root:UP,prefix:'/uploads/',decorateReply:false,cacheControl:false,setHeaders:(res)=>res.header('Cache-Control','public, max-age=31536000, immutable')});
/* Unique entry point for every image upload (article cover, pages, slots, partners): the file is streamed to a
   private temp file, sniffed and cleaned by processUpload() (WebP image + thumbnail with sharp, metadata stripped)
   and only the cleaned result is written to uploads/ and recorded in media_assets with the admin's credit.
   The server no longer hosts videos or audios: they are refused with « Publiez sur YouTube et collez le lien. »
   The old optional client-made "thumb" part is ignored (the server makes its own thumbnails). Failure = upload refused. */
app.post('/api/admin/media',async(req,reply)=>{
 let input:string|null=null,credit='',origName='';
 try{
  for await(const part of req.parts()){
   if(part.type==='field'){if(part.fieldname==='credit')credit=S(part.value,200);continue}
   if(part.fieldname==='file'&&!input){origName=String(part.filename||'');input=await receiveUploadPart(part);continue}
   try{await part.toBuffer()}catch{/* ignored legacy part (e.g. "thumb") */}
  }
  if(!input)return reply.code(400).send({error:'nofile',message:'Aucun fichier reçu.'});
  const res=await processUpload(input,credit,userOf(req)?.id??null,{originalName:origName});
  logActivity(userOf(req),res.duplicate?'media.duplicate':'media.uploaded','media',res.id,res.path,{kind:res.kind,bytes:res.bytes,duplicate:res.duplicate});
  if(!res.duplicate)addContribution(userOf(req)?.id,'media_added','media',res.id,{label:res.path});
  return res;
 }catch(e:any){
  if(e instanceof UploadError)return reply.code(e.status).send({error:e.code,message:e.message});
  if(e?.code==='FST_REQ_FILE_TOO_LARGE'||e?.statusCode===413)return reply.code(413).send({error:'size',message:sizeMessage()});
  if(e?.code==='FST_FILES_LIMIT'||e?.code==='FST_FIELDS_LIMIT'||e?.code==='FST_PARTS_LIMIT')return reply.code(400).send({error:'invalid',message:'Un seul fichier à la fois.'});
  req.log.error(e,'media upload failed');
  return reply.code(500).send({error:'upload_failed',message:'Envoi impossible. Réessayez.'});
 }finally{removeTemp(input)}
});
/* ---- Médiathèque unique (lot 2) : liste paginée/recherche/filtres, fiche, dossiers (admin), tags, doublons,
   usages « Utilisé dans » et suppression protégée. Les droits du lot 4 restent appliqués (métadonnées : admin ou
   propriétaire du fichier ; suppression : admin seulement ; vidéos/audios existants jamais supprimés). ---- */
const META_TEXT=(v:unknown,max:number)=>String(v??'').trim().slice(0,max);
const slugPart=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const mediaFolderById=(id:number|null|undefined)=>{if(!id)return null;return db.prepare('SELECT * FROM media_folders WHERE id=?').get(Number(id)) as any||null};
const folderDto=(f:any)=>({id:f.id,name:f.name,slug:f.slug,pageKey:f.page_key||null,eventItemId:f.event_item_id||null,position:f.position||0,createdAt:f.created_at||null});
const foldersWithCounts=()=>{const counts:Record<string,number>={};for(const r of db.prepare('SELECT folder_id,COUNT(*) n FROM media_assets WHERE folder_id IS NOT NULL GROUP BY folder_id').all() as any[])counts[r.folder_id]=r.n;return (db.prepare('SELECT * FROM media_folders ORDER BY position,id').all() as any[]).map(f=>({...folderDto(f),count:counts[f.id]||0}))};
const allTags=()=> (db.prepare('SELECT t.id,t.name,t.slug,COUNT(at.asset_id) n FROM media_tags t LEFT JOIN media_asset_tags at ON at.tag_id=t.id GROUP BY t.id ORDER BY t.name COLLATE NOCASE').all() as any[]).map(t=>({id:t.id,name:t.name,slug:t.slug,count:t.n||0}));
const tagsOfAssets=()=>{const m:Record<number,{id:number;name:string;slug:string}[]>={};for(const r of db.prepare('SELECT at.asset_id,t.id,t.name,t.slug FROM media_asset_tags at JOIN media_tags t ON t.id=at.tag_id ORDER BY t.name COLLATE NOCASE').all() as any[]){(m[r.asset_id]??=[]).push({id:r.id,name:r.name,slug:r.slug})}return m};
const setAssetTags=(assetId:number,raw:unknown)=>{db.prepare('DELETE FROM media_asset_tags WHERE asset_id=?').run(assetId);if(!Array.isArray(raw))return;
 const seen=new Set<string>();let n=0;
 for(const x of raw){const name=META_TEXT(x,40);if(!name)continue;const slug=slugPart(name);if(!slug||seen.has(slug))continue;seen.add(slug);if(++n>20)break;
  db.prepare('INSERT OR IGNORE INTO media_tags(name,slug) VALUES(?,?)').run(name,slug);const t=db.prepare('SELECT id FROM media_tags WHERE slug=?').get(slug) as any;if(t)db.prepare('INSERT OR IGNORE INTO media_asset_tags(asset_id,tag_id) VALUES(?,?)').run(assetId,t.id)}};
const usageFilterFor=(u:User,rows:any[])=>{if(u.role==='admin')return rows;const vis=new Set((db.prepare('SELECT id FROM items WHERE created_by=? OR live_at IS NOT NULL').all(u.id) as any[]).map(r=>r.id));return rows.filter(r=>r.ref_type!=='item'||vis.has(r.ref_id))};
const mediaDto=(req:any,r:any,tagsMap:Record<number,any[]>,usageCounts:Record<number,number>,folderMap:Record<number,any>)=>{
 const u=userOf(req)!,up=r.uploaded_by?userById(r.uploaded_by):null;
 return {id:r.id,kind:r.kind,path:r.path,thumb:r.thumb_path||null,credit:r.credit||'',title:r.title||'',altFr:r.alt_fr||'',altEn:r.alt_en||'',bytes:r.bytes||null,width:r.width||null,height:r.height||null,mime:r.mime||null,
  cleanVersion:r.clean_version||0,cleanedAt:r.cleaned_at||null,sha256Stored:r.sha256_stored||null,sha256Original:r.sha256_original||null,originalName:r.original_name||null,
  uploadedBy:r.uploaded_by||null,uploader:up?displayName(up):null,createdAt:r.created_at||null,
  folderId:r.folder_id||null,folderName:r.folder_id&&folderMap[r.folder_id]?folderMap[r.folder_id].name:null,tags:tagsMap[r.id]||[],usageCount:usageCounts[r.id]||0,
  canEdit:u.role==='admin'||(r.uploaded_by!=null&&r.uploaded_by===u.id),canDelete:u.role==='admin'}};
const mediaDetail=(req:any,id:number)=>{const r=db.prepare('SELECT * FROM media_assets WHERE id=?').get(id) as any;if(!r)return null;
 const tagsMap=tagsOfAssets(),usageCounts:Record<number,number>={[id]:Number((db.prepare('SELECT COUNT(*) n FROM media_usages WHERE asset_id=?').get(id) as any)?.n||0)};
 const folderMap=Object.fromEntries((db.prepare('SELECT * FROM media_folders').all() as any[]).map(f=>[f.id,f]));
 const u=userOf(req)!;const usages=usageFilterFor(u,db.prepare('SELECT ref_type,ref_id,ref_key,ref_field,label,url FROM media_usages WHERE asset_id=? ORDER BY ref_type,label').all(id) as any[]);
 return {...mediaDto(req,r,tagsMap,usageCounts,folderMap),usages}};
app.get('/api/admin/media/folders',async(req)=>foldersWithCounts());
app.post('/api/admin/media/folders',async(req,reply)=>{if(!requireAdmin(req,reply))return;const b=(req.body??{}) as any,name=META_TEXT(b.name,60);if(!name)return reply.code(400).send({error:'name'});
 const base='folder-'+slugPart(name)||'folder';let slug=base,n=1;while(db.prepare('SELECT 1 FROM media_folders WHERE slug=?').get(slug))slug=base+'-'+(++n);
 const maxPos=Number((db.prepare('SELECT COALESCE(MAX(position),0) m FROM media_folders').get() as any)?.m||0);
 const evItem=b.eventItemId&&Number.isInteger(Number(b.eventItemId))?Number(b.eventItemId):null,pgKey=b.pageKey?META_TEXT(b.pageKey,40)||null:null;
 const r=db.prepare('INSERT INTO media_folders(name,slug,page_key,event_item_id,position,created_at) VALUES(?,?,?,?,?,?)').run(name,slug,pgKey,evItem,maxPos+1,nowIso());
 logActivity(userOf(req),'folder.created','media_folder',Number(r.lastInsertRowid),name,null);return folderDto(mediaFolderById(Number(r.lastInsertRowid)))});
app.patch('/api/admin/media/folders/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const id=Number((req.params as any).id),f=mediaFolderById(id);if(!f)return reply.code(404).send({error:'notfound'});
 const b=(req.body??{}) as any,name='name' in b?META_TEXT(b.name,60):f.name;if(!name)return reply.code(400).send({error:'name'});
 const pos=Number.isInteger(b.position)?Number(b.position):f.position,pgKey='pageKey' in b?(META_TEXT(b.pageKey,40)||null):f.page_key;
 db.prepare('UPDATE media_folders SET name=?,position=?,page_key=? WHERE id=?').run(name,pos,pgKey,id);logActivity(userOf(req),'folder.updated','media_folder',id,name,null);return folderDto(mediaFolderById(id))});
app.delete('/api/admin/media/folders/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const id=Number((req.params as any).id),f=mediaFolderById(id);if(!f)return reply.code(404).send({error:'notfound'});
 db.transaction(()=>{db.prepare('UPDATE media_assets SET folder_id=NULL WHERE folder_id=?').run(id);db.prepare('DELETE FROM media_folders WHERE id=?').run(id)})();logActivity(userOf(req),'folder.deleted','media_folder',id,f.name,null);return {ok:true}});
app.get('/api/admin/media/tags',async()=>allTags());
app.get('/api/admin/media',async(req,reply)=>{const q=(req.query??{}) as any;
 const rows=db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all() as any[];
 const tagsMap=tagsOfAssets(),folderMap=Object.fromEntries((db.prepare('SELECT * FROM media_folders').all() as any[]).map(f=>[f.id,f])),usageCounts:Record<number,number>={};
 for(const r of db.prepare('SELECT asset_id,COUNT(*) n FROM media_usages GROUP BY asset_id').all() as any[])usageCounts[r.asset_id]=r.n;
 let list=rows.map(r=>mediaDto(req,r,tagsMap,usageCounts,folderMap));
 const search=String(q.q??'').trim().toLowerCase();
 if(search)list=list.filter(m=>[m.title,m.altFr,m.altEn,m.credit,m.path,m.originalName,...(m.tags||[]).map(t=>t.name)].some(v=>String(v||'').toLowerCase().includes(search)));
 const type=String(q.type??q.kind??'').trim();if(type&&type!=='all')list=list.filter(m=>m.kind===type);
 const folder=String(q.folder??'').trim();if(folder==='none')list=list.filter(m=>!m.folderId);else if(folder&&folder!=='all')list=list.filter(m=>String(m.folderId)===folder);
 const tag=String(q.tag??'').trim();if(tag)list=list.filter(m=>(m.tags||[]).some(t=>t.slug===tag));
 const sort=String(q.sort??'recent');if(sort==='oldest')list.sort((a,b)=>a.id-b.id);else if(sort==='title')list.sort((a,b)=>String(a.title||a.credit||a.path).localeCompare(String(b.title||b.credit||b.path),'fr'));else if(sort==='size')list.sort((a,b)=>(b.bytes||0)-(a.bytes||0));else list.sort((a,b)=>b.id-a.id);
 const total=list.length,size=Math.min(100,Math.max(1,Number(q.pageSize)||24)),pages=Math.max(1,Math.ceil(total/size)),page=Math.min(pages,Math.max(1,Number(q.page)||1));
 const items=list.slice((page-1)*size,page*size);
 return {items,total,page,pageSize:size,pages,folders:foldersWithCounts(),tags:allTags(),counts:{total:rows.length,unclassified:rows.filter(r=>!r.folder_id).length}}});
app.get('/api/admin/media/:id',async(req,reply)=>{const id=Number((req.params as any).id);const d=mediaDetail(req,id);return d||reply.code(404).send({error:'notfound'})});
app.patch('/api/admin/media/:id',async(req,reply)=>{const id=Number((req.params as any).id),r=db.prepare('SELECT * FROM media_assets WHERE id=?').get(id) as any;if(!r)return reply.code(404).send({error:'notfound'});
 const u=userOf(req)!;if(u.role!=='admin'&&!(r.uploaded_by!=null&&r.uploaded_by===u.id))return reply.code(403).send({error:'forbidden'});
 const b=(req.body??{}) as any,credit='credit' in b?META_TEXT(b.credit,200):r.credit,title='title' in b?META_TEXT(b.title,200):r.title,altFr='altFr' in b?META_TEXT(b.altFr,300):r.alt_fr,altEn='altEn' in b?META_TEXT(b.altEn,300):r.alt_en;
 let folderId=r.folder_id??null;
 if('folderId' in b){if(b.folderId===null||b.folderId===''||b.folderId===undefined){folderId=null}else{const f=mediaFolderById(Number(b.folderId));if(!f)return reply.code(400).send({error:'folder'});folderId=f.id}}
 db.prepare('UPDATE media_assets SET credit=?,title=?,alt_fr=?,alt_en=?,folder_id=? WHERE id=?').run(credit||null,title||null,altFr||null,altEn||null,folderId,id);
 if('tags' in b)setAssetTags(id,b.tags);
 logActivity(u,'media.updated','media',id,r.path,null);return mediaDetail(req,id)});
app.delete('/api/admin/media/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const id=Number((req.params as any).id),r=db.prepare('SELECT * FROM media_assets WHERE id=?').get(id) as any;if(!r)return reply.code(404).send({error:'notfound'});
 if(r.kind!=='image')return reply.code(409).send({error:'archived_media',message:'Les vidéos et audios existants sont conservés et restent lisibles.'});
 rebuildMediaUsages();
 const usages=db.prepare('SELECT ref_type,ref_id,ref_key,ref_field,label,url FROM media_usages WHERE asset_id=? ORDER BY ref_type,label').all(id) as any[];
 if(usages.length)return reply.code(409).send({error:'in_use',message:'Ce fichier est utilisé sur le site : retirez-le d’abord de ses usages.',usages});
 const {unlinkSync}=await import('node:fs');
 for(const p of [r.path,r.thumb_path]){if(p&&String(p).startsWith('/uploads/')){try{unlinkSync(join(UP,String(p).slice(9)))}catch{}}}
 db.transaction(()=>{db.prepare('DELETE FROM media_asset_tags WHERE asset_id=?').run(id);db.prepare('DELETE FROM media_usages WHERE asset_id=?').run(id);db.prepare('DELETE FROM media_assets WHERE id=?').run(id)})();
 logActivity(userOf(req),'media.deleted','media',id,r.path,null);return {ok:true}});

const TYPES=['news','events','podcasts','team','shows','stats','radio'];
/* Content types that can carry a YouTube link (the only way to put a video on the site now). */
const YT_TYPES=['podcasts','shows','events'],YT_ERR='Lien YouTube non reconnu. Collez un lien youtube.com/watch?v=…, youtu.be/… ou youtube.com/shorts/… (ou l’identifiant à 11 caractères).';
/* Optional YouTube link: trimmed; empty removes it; anything that is not a valid YouTube URL / 11-character id is refused. */
function cleanYouTube(d:any,type:string):string|null{
 if(!YT_TYPES.includes(type))return null;
 const raw=typeof d.video_url==='string'?d.video_url.trim():'';
 if(raw&&!ytId(raw))return 'youtube';
 if('video_url' in d||raw)d.video_url=raw;
 return null;
}
const slugify=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'item';
/* Admin item query: working copy (data, media_id) + published snapshot (live_*, lm alias). */
const SEL_ADMIN='SELECT i.*,m.path mpath,m.thumb_path mthumb,m.credit mcredit,lm.path lmpath,lm.thumb_path lmthumb,lm.credit lmcredit,(SELECT views FROM news_views v WHERE v.item_id=i.id) views FROM items i LEFT JOIN media_assets m ON m.id=i.media_id LEFT JOIN media_assets lm ON lm.id=i.live_media_id';
/* Public item query: only the published snapshot (live_data / live_media_id / live_date); never the working copy. */
const SEL_PUB='SELECT i.id,i.type,i.slug,i.status,i.created_by,i.live_at,i.live_date pub_date,i.live_media_id,i.live_data pub_data,i.updated_at,lm.path mpath,lm.thumb_path mthumb,lm.credit mcredit,lm.width lmwidth,(SELECT views FROM news_views v WHERE v.item_id=i.id) views FROM items i LEFT JOIN media_assets lm ON lm.id=i.live_media_id';
const safeParse=(s:any,f:any={})=>{try{const v=JSON.parse(s);return v&&typeof v==='object'?v:f}catch{return f}};
const okType=(req:any,reply:any)=>{if(TYPES.includes(req.params.type))return true;reply.code(404).send({error:'type'});return false};
const parse=(req:any)=>{const b=(req.body??{}) as any,d=b.data&&typeof b.data==='object'&&!Array.isArray(b.data)?b.data:null,j=JSON.stringify(d);
 return d&&j.length<50000?{d,j,pub:b.published?1:0,date:S(b.date,30)||null,m:Number(b.mediaId)||null,rev:Number.isInteger(b.rev)?b.rev:null}:null};
/* Light save normalisation (a draft may be incomplete; full checks happen on Soumettre / Publier). */
function normalizeNews(d:any):string|null{
 const a=typeof d.author==='string'?d.author.trim():'';d.author=a||DEFAULT_AUTHOR;
 if(!getAuthor(d.author))return 'author';
 const cs=cleanSources(d.sources);if(!cs.ok)return 'sources';d.sources=cs.sources;
 if(d.image_alt&&typeof d.image_alt==='object')d.image_alt={fr:String(d.image_alt.fr||'').slice(0,300),en:String(d.image_alt.en||'').slice(0,300)};
 /* Lot 5 : corps HTML assaini à l'enregistrement (les anciens textes restent en format text). */
 sanitizeNewsBodies(d);
 if(d.seo_title&&typeof d.seo_title==='object')d.seo_title={fr:String(d.seo_title.fr||'').slice(0,120),en:String(d.seo_title.en||'').slice(0,120)};
 if(d.seo_description&&typeof d.seo_description==='object')d.seo_description={fr:String(d.seo_description.fr||'').slice(0,200),en:String(d.seo_description.en||'').slice(0,200)};
 /* Magazine layout options: pinned « À la une », « En images » photo essay, tags. */
 d.featured=!!d.featured;d.photo=!!d.photo;d.tags=cleanTags(d.tags);
 return null}
const itemLabel=(type:string,d:any)=>{const t=type==='shows'?d?.name:type==='team'?d?.name:type==='stats'?d?.label:d?.title;const s=typeof t==='string'?t:(t?.fr||t?.en||'');return S(s,160)||type};
/* Full validation (FR required, EN optional); an existing online cover kept unchanged is not re-checked for size. */
function missingFor(type:string,row:any,data:any,mediaId:number|null){const missing=validateItemForPublish({type,data,mediaId});if(missing.length&&row?.live_at&&mediaId&&mediaId===row.live_media_id)return missing.filter(x=>!x.code.startsWith('image'));return missing}
/* Admin row: working copy for the owner and for admins; published items of others are shown as their live snapshot. */
const adminRow=(r:any,viewer:User)=>{const own=viewer.role==='admin'||r.created_by===viewer.id;
 if(!own){return {id:r.id,slug:r.slug,type:r.type,published:true,live:true,status:'published',live_at:r.live_at||null,date:r.live_date,updated_at:r.updated_at||null,media:r.lmpath?{id:r.live_media_id,path:r.lmpath,thumb:r.lmthumb||null,credit:r.lmcredit}:null,data:safeParse(r.live_data),readOnly:true,...(r.type==='news'?{views:Number(r.views||0)}:{})}}
 return {id:r.id,slug:r.slug,type:r.type,published:!!r.live_at,live:!!r.live_at,live_at:r.live_at||null,date:r.date,updated_at:r.updated_at||null,status:r.status,rev:r.rev,created_by:r.created_by,updated_by:r.updated_by,submitted_at:r.submitted_at||null,reviewed_at:r.reviewed_at||null,review_comment:r.review_comment||null,live_date:r.live_date||null,hasRevision:!!r.live_at&&r.status!=='published',media:r.mpath?{id:r.media_id,path:r.mpath,thumb:r.mthumb||null,credit:r.mcredit}:null,data:safeParse(r.data),...(r.type==='news'?{views:Number(r.views||0)}:{})}};
/* Public item shape: published snapshot only, without admin workflow fields (never in #ict-init / public API).
   News items carry their resolved author (team row: name, role, bio, photo, author page slug), reading time and views. */
const publicRow=(r:any)=>{const data=safeParse(r.pub_data),srcset=r.mpath?imageSrcset(r.mpath,r.mthumb||null,r.lmwidth):'';
 return {id:r.id,slug:r.slug,date:r.pub_date||r.live_date||null,updated_at:r.live_at||r.pub_date||r.live_date||null,media:r.mpath?{id:r.live_media_id,path:r.mpath,thumb:r.mthumb||null,credit:r.mcredit,...(srcset?{srcset}:{})}:null,...(r.type==='news'?{author:authorForItem(data),reading:{fr:readingMinutes(data,'fr'),en:readingMinutes(data,'en')},views:Number(r.views||0),enReady:hasTranslation(data,['title','body'],'en')}:{}),data}};
const publicItems=(type:string)=> (db.prepare(SEL_PUB+' WHERE i.type=? AND i.live_at IS NOT NULL ORDER BY i.live_date DESC,i.id DESC').all(type) as any[]).map(publicRow);
const publicItem=(type:string,slug:string)=>{const r=db.prepare(SEL_PUB+' WHERE i.type=? AND i.slug=? AND i.live_at IS NOT NULL').get(type,slug) as any;return r?publicRow(r):null};
app.get('/api/items/:type',async(req,reply)=>{if(!okType(req,reply))return;return publicItems((req.params as any).type)});
app.get('/api/items/:type/:slug',async(req,reply)=>{if(!okType(req,reply))return;const p=req.params as any;const it=publicItem(p.type,p.slug);return it||reply.code(404).send({error:'notfound'})});
/* Public view counter for published news (called once per article per browser session by the article page). */
app.post('/api/items/news/:slug/view',lim(120),async(req,reply)=>{const slug=S((req.params as any).slug,200);
 const r=db.prepare("SELECT id FROM items WHERE type='news' AND slug=? AND live_at IS NOT NULL").get(slug) as any;if(!r)return reply.code(404).send({error:'notfound'});
 db.prepare('INSERT INTO news_views(item_id,views,updated_at) VALUES(?,1,?) ON CONFLICT(item_id) DO UPDATE SET views=views+1,updated_at=excluded.updated_at').run(r.id,new Date().toISOString());
 const v=db.prepare('SELECT views FROM news_views WHERE item_id=?').get(r.id) as any;return {ok:true,views:Number(v?.views||0)}});
/* Author page data (only for authors with at least one published news item). */
app.get('/api/authors/:slug',async(req,reply)=>{const slug=S((req.params as any).slug,120);const author=getAuthor(slug);if(!author||!authorHasArticles(slug))return reply.code(404).send({error:'notfound'});
 return {author,items:publicItems('news').filter((it:any)=>it.author?.slug===slug)}});

/* ---- Admin content (lot 4): roles, workflow draft → pending → published | changes, live_* protection, rev 409 ---- */
/* List/search/filter/sort/paginate (lot 1). Without query parameters the legacy array is returned; with any
   filter/sort/page parameter the response is {items,total,page,pageSize,pages}. */
const ITEM_QS=['q','search','status','category','author','from','to','sort','page','pageSize'];
const itemText=(x:any)=>{const d=x.data||{};return [x.slug,x.status,x.data?.author,JSON.stringify(d)].filter(Boolean).join(' ').toLowerCase()};
app.get('/api/admin/items/:type',async(req,reply)=>{if(!okType(req,reply))return;const u=userOf(req)!;const q=(req.query??{}) as any;
 const rows=db.prepare(SEL_ADMIN+' WHERE i.type=? ORDER BY COALESCE(i.live_date,i.date) DESC,i.id DESC').all((req.params as any).type) as any[];
 let list=rows.filter(r=>canViewItem(u,r)).map(r=>adminRow(r,u));
 if(!ITEM_QS.some(k=>k in q))return list;
 const search=String(q.q??q.search??'').trim().toLowerCase();
 if(search)list=list.filter(x=>itemText(x).includes(search));
 const status=String(q.status??'').trim();if(status)list=list.filter(x=>(x.status||'draft')===status);
 const category=String(q.category??'').trim().toLowerCase();if(category)list=list.filter(x=>{const c=x.data?.category;const s=typeof c==='string'?c:(c?.fr||'')+' '+(c?.en||'');return s.toLowerCase().includes(category)});
 const author=String(q.author??'').trim();if(author)list=list.filter(x=>String(x.data?.author||'')===author);
 const from=String(q.from??'').trim(),to=String(q.to??'').trim();
 if(from||to)list=list.filter(x=>{const d=String(x.date||x.live_date||'').slice(0,10);if(!d)return false;if(from&&d<from)return false;if(to&&d>to)return false;return true});
 const sort=String(q.sort??'date_desc');
 const titleOf=(x:any)=>{const d=x.data||{},t=d.title||d.name||d.label;return String(typeof t==='string'?t:(t?.fr||t?.en||x.slug||'')).toLowerCase()};
 if(sort==='updated_desc')list=[...list].sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
 else if(sort==='title_asc')list=[...list].sort((a,b)=>titleOf(a).localeCompare(titleOf(b),'fr'));
 else list=[...list].sort((a,b)=>String(b.date||b.live_date||'').localeCompare(String(a.date||a.live_date||'')));
 const total=list.length,size=Math.min(50,Math.max(1,Number(q.pageSize)||10)),page=Math.max(1,Number(q.page)||1),pages=Math.max(1,Math.ceil(total/size));
 const items=total?list.slice((Math.min(page,pages)-1)*size,Math.min(page,pages)*size):[];
 return {items,total,page:Math.min(page,pages),pageSize:size,pages}});
/* ---- Global admin search (lot 1): items, media, pages/slots (admin), requests (admin only); filtered by role. ---- */
app.get('/api/admin/search',async(req,reply)=>{
 const u=userOf(req)!,admin=u.role==='admin',q=S((req.query as any)?.q,120),s=q.toLowerCase();
 const empty={q,items:[],media:[],pages:[],slots:[],requests:[]};if(!s)return empty;
 const rows=db.prepare(SEL_ADMIN+' ORDER BY COALESCE(i.live_date,i.date) DESC,i.id DESC').all() as any[];
 const items=rows.filter(r=>TYPES.includes(r.type)&&canViewItem(u,r)).map(r=>adminRow(r,u)).filter(x=>itemText(x).includes(s)).slice(0,20)
  .map(x=>({id:x.id,type:x.type,slug:x.slug,label:itemLabel(x.type,x.data),status:x.status,live:!!x.live,readOnly:!!x.readOnly,date:x.date||x.live_date||null,updated_at:x.updated_at||null}));
 const media=(db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all() as any[]).filter(r=>[r.title,r.credit,r.path,r.alt_fr,r.alt_en].some(v=>String(v||'').toLowerCase().includes(s))).slice(0,12)
  .map(r=>({id:r.id,kind:r.kind,path:r.path,thumb:r.thumb_path||null,title:r.title||'',credit:r.credit||''}));
 const pages=admin?pagesData().pages.filter(p=>[p.label,p.fr,p.en,p.key].some(v=>String(v||'').toLowerCase().includes(s))).slice(0,10).map(p=>({key:p.key,label:p.label,url:p.urlFr,slotsTotal:p.slotsTotal,slotsFilled:p.slotsFilled,missingTexts:p.texts.missing})):[];
 const slots=admin?visibleSlots().filter(x=>[x.id,x.label].some(v=>String(v||'').toLowerCase().includes(s))).slice(0,12).map(x=>({id:x.id,label:x.label,page:slotPageOf(x.page)})):[];
 const requests=admin?[
  ...(db.prepare('SELECT * FROM quotes ORDER BY created_at DESC,id DESC').all() as any[]).filter(r=>[r.full_name,r.email,r.phone,r.service,r.event_type,r.message].some(v=>String(v||'').toLowerCase().includes(s))).slice(0,6).map(r=>({kind:'quote',id:r.id,label:`${r.full_name} · ${r.service||r.event_type||'Devis'}`,created_at:r.created_at,status:r.status})),
  ...(db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC,id DESC').all() as any[]).filter(r=>[r.name,r.email,r.subject,r.message].some(v=>String(v||'').toLowerCase().includes(s))).slice(0,6).map(r=>({kind:'message',id:r.id,label:`${r.subject} · ${r.name}`,created_at:r.created_at,status:r.handled_at?'handled':'todo'})),
 ]:[];
 return {q,items,media,pages,slots,requests};
});
app.get('/api/admin/items/:type/:id',async(req,reply)=>{if(!okType(req,reply))return;const u=userOf(req)!,p=req.params as any;
 const r=db.prepare(SEL_ADMIN+' WHERE i.id=? AND i.type=?').get(p.id,p.type) as any;
 if(!r||!canViewItem(u,r))return reply.code(404).send({error:'notfound'});
 return adminRow(r,u)});
app.post('/api/admin/items/:type',async(req,reply)=>{if(!okType(req,reply))return;const b=parse(req);if(!b)return reply.code(400).send({error:'invalid'});
 const u=userOf(req)!,type=(req.params as any).type;
 if(type==='news'){const err=normalizeNews(b.d);if(err)return reply.code(400).send({error:err})}
 const ytErr=cleanYouTube(b.d,type);if(ytErr)return reply.code(400).send({error:ytErr,message:YT_ERR});b.j=JSON.stringify(b.d);
 /* Only a main administrator can create an item already published (published:true); an intern always creates a draft. */
 const wantPub=u.role==='admin'&&b.pub===1;
 if(wantPub){const missing=validateItemForPublish({type,data:b.d,mediaId:b.m});if(missing.length)return reply.code(422).send({error:'missing',missing:missing.map(x=>x.code),fields:missing})}
 const base=slugify(S(b.d.title?.en||b.d.title?.fr||b.d.name||b.d.label?.en||b.d.label?.fr,120));let slug=base,n=1;
 while(db.prepare('SELECT 1 FROM items WHERE type=? AND slug=?').get(type,slug))slug=base+'-'+(++n);
 const now=nowIso();
 const r=db.prepare("INSERT INTO items(type,slug,published,date,media_id,data,updated_at,status,live_data,live_media_id,live_date,live_at,created_by,updated_by,rev) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)").run(type,slug,wantPub?1:0,b.date,b.m,b.j,now,wantPub?'published':'draft',wantPub?b.j:null,wantPub?b.m:null,wantPub?b.date:null,wantPub?now:null,u.id,u.id);
 const id=Number(r.lastInsertRowid),lab=itemLabel(type,b.d);
 logHistory(id,u.id,'created',null,'draft',null);logActivity(u,'item.created',type,id,lab,null);
 addContribution(u.id,'item_created',type,id,{at:now,label:lab});
 if(wantPub){logHistory(id,u.id,'published','draft','published',null);logActivity(u,'item.published',type,id,lab,null);addContribution(u.id,'item_published',type,id,{at:now,label:lab})}
 rebuildMediaUsages();return {ok:true,id,slug,status:wantPub?'published':'draft',rev:0}});
app.put('/api/admin/items/:type/:id',async(req,reply)=>{if(!okType(req,reply))return;const b=parse(req);if(!b)return reply.code(400).send({error:'invalid'});const p=req.params as any,u=userOf(req)!;
 const old=db.prepare(SEL_ADMIN+' WHERE i.id=? AND i.type=?').get(p.id,p.type) as any;if(!old)return reply.code(404).send({error:'notfound'});
 if(!canViewItem(u,old))return reply.code(404).send({error:'notfound'});
 if(!canEditItem(u,old))return reply.code(403).send({error:'forbidden'});
 if(b.rev===null)return reply.code(400).send({error:'invalid'});
 if(b.rev!==old.rev)return reply.code(409).send({error:'conflict',rev:old.rev});
 if(p.type==='news'){const err=normalizeNews(b.d);if(err)return reply.code(400).send({error:err})}
 const ytErr=cleanYouTube(b.d,p.type);if(ytErr)return reply.code(400).send({error:ytErr,message:YT_ERR});b.j=JSON.stringify(b.d);
 const now=nowIso();
 /* Never touch live_*: an online item edited becomes a revision draft (live snapshot stays online); changes → draft; draft stays draft. */
 const revising=!!old.live_at;let status=old.status;
 if(revising)status='draft';else if(status==='changes')status='draft';
 const r=db.prepare('UPDATE items SET date=?,media_id=?,data=?,updated_at=?,status=?,updated_by=?,rev=rev+1 WHERE id=? AND type=? AND rev=?').run(b.date,b.m,b.j,now,status,u.id,p.id,p.type,old.rev);
 if(r.changes!==1)return reply.code(409).send({error:'conflict',rev:Number((db.prepare('SELECT rev FROM items WHERE id=?').get(p.id) as any)?.rev??0)});
 if(revising&&old.status==='published'){logHistory(old.id,u.id,'revised','published','draft',null);logActivity(u,'item.revised',p.type,old.id,itemLabel(p.type,b.d),{onlineUnchanged:true})}
 /* Présence : une modification manuelle compte (1 pt par contenu et par jour) ; l'enregistrement automatique est ignoré. */
 if((req.body as any)?.autosave!==true){logActivity(u,'item.updated',p.type,old.id,itemLabel(p.type,b.d),null);addContribution(u.id,'item_updated',p.type,old.id,{at:now,label:itemLabel(p.type,b.d)})}
 rebuildMediaUsages();return {ok:true,id:old.id,rev:old.rev+1,status,live:revising,live_at:old.live_at||null,hasRevision:revising&&status!=='published'}});
app.post('/api/admin/items/:type/:id/submit',async(req,reply)=>{if(!okType(req,reply))return;const p=req.params as any,u=userOf(req)!;
 const old=db.prepare('SELECT * FROM items WHERE id=? AND type=?').get(p.id,p.type) as any;if(!old)return reply.code(404).send({error:'notfound'});
 if(!canViewItem(u,old))return reply.code(404).send({error:'notfound'});
 if(!canSubmitItem(u,old))return reply.code(403).send({error:'forbidden'});
 const rev=(req.body as any)?.rev;if(rev!==undefined&&rev!==old.rev)return reply.code(409).send({error:'conflict',rev:old.rev});
 const data=safeParse(old.data);const missing=missingFor(p.type,old,data,old.media_id);
 if(missing.length)return reply.code(422).send({error:'missing',missing:missing.map(x=>x.code),fields:missing});
 const now=nowIso();
 const r=db.prepare("UPDATE items SET status='pending',submitted_at=?,updated_at=?,updated_by=?,rev=rev+1,review_comment=NULL WHERE id=? AND type=? AND rev=?").run(now,now,u.id,p.id,p.type,old.rev);
 if(r.changes!==1)return reply.code(409).send({error:'conflict',rev:Number((db.prepare('SELECT rev FROM items WHERE id=?').get(p.id) as any)?.rev??0)});
 logHistory(old.id,u.id,'submitted',old.status,'pending',null);logActivity(u,'item.submitted',p.type,old.id,itemLabel(p.type,data),null);
 addContribution(u.id,'item_submitted',p.type,old.id,{at:now,label:itemLabel(p.type,data)});
 return {ok:true,id:old.id,status:'pending',rev:old.rev+1}});
app.post('/api/admin/items/:type/:id/publish',async(req,reply)=>{if(!okType(req,reply))return;if(!requireAdmin(req,reply))return;const p=req.params as any,u=userOf(req)!;
 const old=db.prepare('SELECT * FROM items WHERE id=? AND type=?').get(p.id,p.type) as any;if(!old)return reply.code(404).send({error:'notfound'});
 const rev=(req.body as any)?.rev;if(rev!==undefined&&rev!==old.rev)return reply.code(409).send({error:'conflict',rev:old.rev});
 const data=safeParse(old.data);if(p.type==='news')sanitizeNewsBodies(data);
 const missing=missingFor(p.type,old,data,old.media_id);
 if(missing.length)return reply.code(422).send({error:'missing',missing:missing.map(x=>x.code),fields:missing});
 const now=nowIso(),jdata=JSON.stringify(data),r=db.prepare("UPDATE items SET data=?,live_data=?,live_media_id=media_id,live_date=date,live_at=COALESCE(live_at,?),published=1,status='published',reviewed_by=?,reviewed_at=?,review_comment=NULL,updated_by=?,rev=rev+1 WHERE id=? AND type=? AND rev=?").run(jdata,jdata,now,u.id,now,u.id,p.id,p.type,old.rev);
 if(r.changes!==1)return reply.code(409).send({error:'conflict',rev:Number((db.prepare('SELECT rev FROM items WHERE id=?').get(p.id) as any)?.rev??0)});
 logHistory(old.id,u.id,'published',old.status,'published',null);logActivity(u,'item.published',p.type,old.id,itemLabel(p.type,data),{revision:!!old.live_at});
 /* Publication créditée à l'auteur du contenu (created_by), même si c'est la direction qui valide. */
 addContribution(old.created_by??u.id,'item_published',p.type,old.id,{at:now,label:itemLabel(p.type,data)});
 rebuildMediaUsages();return {ok:true,id:old.id,status:'published',rev:old.rev+1}});
app.post('/api/admin/items/:type/:id/request-changes',async(req,reply)=>{if(!okType(req,reply))return;if(!requireAdmin(req,reply))return;const p=req.params as any,u=userOf(req)!;
 const b=(req.body??{}) as any,comment=S(b.comment,2000);if(!comment)return reply.code(400).send({error:'comment',message:'Un commentaire est obligatoire pour demander des corrections.'});
 const old=db.prepare('SELECT * FROM items WHERE id=? AND type=?').get(p.id,p.type) as any;if(!old)return reply.code(404).send({error:'notfound'});
 if(old.status!=='pending')return reply.code(409).send({error:'invalid_state'});
 if(b.rev!==undefined&&b.rev!==old.rev)return reply.code(409).send({error:'conflict',rev:old.rev});
 const now=nowIso(),r=db.prepare("UPDATE items SET status='changes',review_comment=?,reviewed_by=?,reviewed_at=?,updated_at=?,rev=rev+1 WHERE id=? AND type=? AND rev=?").run(comment,u.id,now,now,p.id,p.type,old.rev);
 if(r.changes!==1)return reply.code(409).send({error:'conflict',rev:Number((db.prepare('SELECT rev FROM items WHERE id=?').get(p.id) as any)?.rev??0)});
 logHistory(old.id,u.id,'changes_requested','pending','changes',comment);logActivity(u,'item.changes_requested',p.type,old.id,itemLabel(p.type,safeParse(old.data)),{comment});
 return {ok:true,id:old.id,status:'changes',rev:old.rev+1,comment}});
app.post('/api/admin/items/:type/:id/unpublish',async(req,reply)=>{if(!okType(req,reply))return;if(!requireAdmin(req,reply))return;const p=req.params as any,u=userOf(req)!;
 const old=db.prepare('SELECT * FROM items WHERE id=? AND type=?').get(p.id,p.type) as any;if(!old)return reply.code(404).send({error:'notfound'});
 if(!old.live_at)return reply.code(409).send({error:'not_published'});
 const rev=(req.body as any)?.rev;if(rev!==undefined&&rev!==old.rev)return reply.code(409).send({error:'conflict',rev:old.rev});
 const now=nowIso(),r=db.prepare("UPDATE items SET live_data=NULL,live_media_id=NULL,live_date=NULL,live_at=NULL,published=0,status='draft',updated_at=?,updated_by=?,rev=rev+1 WHERE id=? AND type=? AND rev=?").run(now,u.id,p.id,p.type,old.rev);
 if(r.changes!==1)return reply.code(409).send({error:'conflict',rev:Number((db.prepare('SELECT rev FROM items WHERE id=?').get(p.id) as any)?.rev??0)});
 logHistory(old.id,u.id,'unpublished',old.status,'draft',null);logActivity(u,'item.unpublished',p.type,old.id,itemLabel(p.type,safeParse(old.data)),null);
 rebuildMediaUsages();return {ok:true,id:old.id,status:'draft',rev:old.rev+1}});
app.get('/api/admin/items/:type/:id/history',async(req,reply)=>{if(!okType(req,reply))return;const p=req.params as any,u=userOf(req)!;
 const old=db.prepare('SELECT id,created_by,live_at,status,type,slug FROM items WHERE id=? AND type=?').get(p.id,p.type) as any;if(!old||!canViewItem(u,old))return reply.code(404).send({error:'notfound'});
 if(!canHistoryItem(u,old))return reply.code(403).send({error:'forbidden'});
 return itemHistory(old.id)});
app.delete('/api/admin/items/:type/:id',async(req,reply)=>{if(!okType(req,reply))return;const p=req.params as any,u=userOf(req)!;
 const old=db.prepare('SELECT * FROM items WHERE id=? AND type=?').get(p.id,p.type) as any;if(!old||!canViewItem(u,old))return reply.code(404).send({error:'notfound'});
 if(!canDeleteItem(u,old))return reply.code(403).send({error:'forbidden'});
 const lab=itemLabel(p.type,safeParse(old.data));
 db.transaction(()=>{db.prepare('DELETE FROM item_history WHERE item_id=?').run(old.id);db.prepare('DELETE FROM items WHERE id=? AND type=?').run(p.id,p.type)})();
 logActivity(u,'item.deleted',p.type,old.id,lab,{wasLive:!!old.live_at,status:old.status});rebuildMediaUsages();return {ok:true}});

const PUB=['site_name','email','phone','whatsapp','facebook','instagram','youtube','tiktok'],ALL=[...PUB,'notify_email'];
const okVal=(k:string,v:string)=>!v||(k==='email'||k==='notify_email'?mailOk(v):['facebook','instagram','youtube','tiktok'].includes(k)?/^https?:\/\/\S+$/i.test(v):k==='phone'||k==='whatsapp'?/^[+\d\s().-]{6,30}$/.test(v):true);
const getS=(keys:string[])=>Object.fromEntries((db.prepare('SELECT key,value FROM settings').all() as any[]).filter(r=>keys.includes(r.key)&&r.value).map(r=>[r.key,r.value]));
app.get('/api/settings',async()=>getS(PUB));
/* Admin settings: a main administrator sees everything; an intern only gets the public fields (never notify_email or other private settings). */
app.get('/api/admin/settings',async(req)=>isAdmin(req)?getS(ALL):getS(PUB));
app.put('/api/admin/settings',async(req,reply)=>{if(!requireAdmin(req,reply))return;const b=(req.body??{}) as any,ins=db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
 for(const k of ALL)if(k in b&&!okVal(k,S(b[k],200)))return reply.code(400).send({error:k});
 for(const k of ALL)if(k in b)ins.run(k,S(b[k],200));rebuildMediaUsages();return {ok:true}});
/* Admin > Réglages: send a test notification e-mail (checks SMTP + recipient configuration). */
app.post('/api/admin/notify-test',lim(5),async(req,reply)=>{if(!requireAdmin(req,reply))return;
 try{const r=await sendTestEmail();return {ok:true,to:r.to}}catch(e){return reply.code(400).send({error:'notify_test',message:(e as Error).message||'Envoi impossible.'})}});
/* Editorial policy (admin > Politique éditoriale): draft text, not public until published AND non-empty. */
app.get('/api/editorial-policy',async()=>{const p=readPolicy();return p.published?{published:true,fr:p.fr,en:p.en}:{published:false,fr:'',en:''}});
app.get('/api/admin/editorial-policy',async()=>readPolicy());
app.put('/api/admin/editorial-policy',{bodyLimit:200000},async(req,reply)=>{if(!requireAdmin(req,reply))return;const b=(req.body??{}) as any,fr=S(b.fr,100000),en=S(b.en,100000),published=!!b.published;
 if(published&&!fr.trim()&&!en.trim())return reply.code(400).send({error:'empty'});
 db.prepare("INSERT INTO settings(key,value) VALUES('editorial_policy',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify({fr,en,published}));return {ok:true}});


const PRICE_IDS=['weddings','birthdays','meetings','conferences','concerts'];
const readPrices=()=>{try{const r=db.prepare("SELECT value FROM settings WHERE key='prices'").get() as any;return r?JSON.parse(r.value):{}}catch{return {}}};
app.get('/api/prices',async()=>readPrices());
app.get('/api/admin/prices',async()=>readPrices());
app.put('/api/admin/prices',async(req,reply)=>{if(!requireAdmin(req,reply))return;const b=(req.body??{}) as any,out:Record<string,number[]>={};
 for(const id of PRICE_IDS){const a=b[id];if(!Array.isArray(a)||a.length!==5||!a.every((n:unknown)=>Number.isInteger(n)&&(n as number)>=0&&(n as number)<=10_000_000))return reply.code(400).send({error:id});out[id]=a}
 db.prepare("INSERT INTO settings(key,value) VALUES('prices',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(out));return {ok:true}});

/* ---- Créatifs page texts (admin « Créatifs »): flat key → text overrides stored as JSON in settings.production_content.
   The public page falls back to the defaults in src/data/production.ts for every missing key. ---- */
const prodContent=()=>{try{const r=db.prepare("SELECT value FROM settings WHERE key='production_content'").get() as any;const o=r?.value?JSON.parse(r.value):{};return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch{return {}}};
app.get('/api/production-content',async()=>prodContent());
app.get('/api/admin/production-content',async()=>prodContent());
app.put('/api/admin/production-content',{bodyLimit:400000},async(req,reply)=>{
 if(!requireAdmin(req,reply))return;
 const b=(req.body??{}) as any;if(!b||typeof b!=='object'||Array.isArray(b))return reply.code(400).send({error:'invalid'});
 const out:Record<string,string>={};let n=0;
 for(const [k,v] of Object.entries(b)){
  if(!/^[a-zA-Z0-9_.-]{1,80}$/.test(k)||typeof v!=='string'||v.length>4000)return reply.code(400).send({error:'invalid'});
  if(!v.trim())continue;if(++n>1200)return reply.code(400).send({error:'invalid'});out[k]=v;
 }
 db.prepare("INSERT INTO settings(key,value) VALUES('production_content',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(out));rebuildMediaUsages();return {ok:true,count:n};
});

const CATN:Record<string,string>={weddings:'Mariages',birthdays:'Anniversaires',meetings:'Réunions',conferences:'Conférences',concerts:'Concerts'};
const MENUN:Record<string,string>={home:'Accueil',about:'À propos',radio:'Programmes',tv:'Émissions',news:'Actualités',events:'Événements',podcasts:'Podcasts',music:'Musique',team:'Notre équipe',services:'Services médias',contact:'Contact'};
const SLOTS:{id:string;label:string;page:string;kind?:'image'|'video'}[]=[
 /* home hero (chapter 01): legacy slot kept for an old uploaded MP4 (no longer displayed; new video uploads are refused) */
 {id:'home.hero.video',label:'Accueil · vidéo d’ouverture (archive : les vidéos ne sont plus hébergées ; un éventuel fichier existant reste lisible)',page:'home',kind:'video'},
 /* 25 Dec 2026 (3rd pass): the home hero has one photo per side (split.media / split.production) instead of a
    slideshow; a YouTube video can replace that photo on the home screen (admin > Photos et vidéos du site, /api/hero). */
 /* Production / Media split (home first screen, top of Media Services, and the two pages' heroes) */
 {id:'split.production',label:'Créatifs · photo du côté Créatifs, à droite (paysage 16:9, sujet au centre)',page:'split'},
 {id:'split.media',label:'Média · photo du côté Média, à gauche (paysage 16:9, sujet au centre)',page:'split'},
 {id:'home.hero.still',label:'Accueil · image fixe d’ouverture (16:9) : affichée avant la vidéo, à sa place si les animations sont réduites, ou seule s’il n’y a pas de vidéo',page:'home'},
 /* 25 Dec v2: the media chapters moved to the Media page; their slots keep the same ids */
 ...['Le Journal','Our Genius','Conseil étudiant','Micro-trottoir','Angle Mort','YAHBAD'].map((n,i)=>({id:`home.shows.${i+1}`,label:`Média · galerie des émissions · ${n} (format 4:5)`,page:'media'})),
 ...Array.from({length:12},(_,i)=>({id:`home.moments.${i+1}`,label:`Média · Moments n°${i+1} (format 3:2)`,page:'media'})),
 /* Partner logos on the home page (horizontal marquee) are managed in the admin « Partenaires » tab now: see /api/partners below. */
 {id:'about.main',label:'À propos · image principale (format 16:9)',page:'about'},
 ...PRICE_IDS.map(id=>({id:`services.${id}.photo`,label:`Services médias · ${CATN[id]} (format carré 1:1)`,page:'services'})),
 /* Créatifs — Creative Production & Communication Studio (src/Production.tsx) */
 {id:'production.about',label:'Créatifs · À propos, photo du studio (paysage 4:3)',page:'production'},
 ...[['audiovisual','Audiovisuel'],['digital','Communication digitale'],['graphic','Design graphique & branding'],['web','Conception & développement web'],['creative','Solutions créatives']].map(([k,n])=>({id:`production.svc.${k}`,label:`Créatifs · Service ${n} (paysage 4:3)`,page:'production'})),
 {id:'production.event',label:'Créatifs · Couverture d’événements, photo d’illustration (paysage 16:10)',page:'production'},
 ...['Photographie','Couverture d’événements','Design graphique','Communication digitale','Vidéographie','Branding','Design de sites web','Couverture d’événements','Photographie','Design graphique','Design de sites web','Communication digitale','Vidéographie','Branding'].map((c,i)=>({id:`production.work.${i+1}`,label:`Créatifs · Portfolio n°${i+1} (${c}, paysage 4:3)`,page:'production'})),
 /* menu previews (src/components/Nav.tsx), one per page; empty = the page's own photo, else a numbered tile */
 ...Object.entries(MENUN).map(([k,n])=>({id:`menu.${k}`,label:`Menu · aperçu « ${n} » (format 4:5)`,page:'menu'}))];
const kindOf=(id:string)=>SLOTS.find(x=>x.id===id)?.kind||'image';
const slotRows=()=>(db.prepare("SELECT s.slot_id,m.id mid,m.path,m.thumb_path,m.credit,m.kind FROM media_slots s JOIN media_assets m ON m.id=s.asset_id").all() as any[]).filter(r=>r.kind===kindOf(r.slot_id));
const publicSlots=()=>Object.fromEntries(slotRows().map(r=>{const d=imgDims(r.path),t=imgDims(r.thumb_path),srcset=imageSrcset(r.path,r.thumb_path||null,d?.w);
 return [r.slot_id,{path:r.path,thumb:r.thumb_path||null,credit:r.credit||'',kind:r.kind,...(d?{w:d.w,h:d.h}:{}),...(t?{tw:t.w,th:t.h}:{}),...(srcset?{srcset}:{})}]}));
app.get('/api/slots',async()=>publicSlots());
app.get('/api/admin/slots',async()=>{const m=Object.fromEntries(slotRows().map(r=>[r.slot_id,{id:r.mid,path:r.path,thumb:r.thumb_path||null,credit:r.credit||''}]));return SLOTS.map(x=>({...x,kind:x.kind||'image',media:m[x.id]||null}))});
app.put('/api/admin/slots/:id',async(req,reply)=>{if(!requireAdmin(req,reply))return;const def=SLOTS.find(x=>x.id===(req.params as any).id);if(!def)return reply.code(404).send({error:'slot'});
 const mid=(req.body as any)?.mediaId;
 if(mid===null)db.prepare('DELETE FROM media_slots WHERE slot_id=?').run(def.id);
 else{if(!db.prepare("SELECT 1 FROM media_assets WHERE id=? AND kind=?").get(Number(mid),def.kind||'image'))return reply.code(400).send({error:'media'});
  db.prepare('INSERT INTO media_slots(slot_id,page,aspect,asset_id) VALUES(?,?,NULL,?) ON CONFLICT(slot_id) DO UPDATE SET asset_id=excluded.asset_id').run(def.id,def.page,Number(mid))}
 rebuildMediaUsages();return {ok:true}});
/* ---- Partners (admin « Partenaires »): names + optional logo, in display order, stored as JSON under settings.partners.
   No saved list yet: the 8 partner names from the business plan, picking up any logo uploaded in the old home.partners.N slots. ---- */
type Partner={name:string;mediaId:number|null};
const PARTNER_DEF=['ONIES','Complexe sportif d’Olembé','V-Gaming / V-Groupe','Metrobonde','Miss Universe Cameroon','Tracon SARL','BaBal','Tchakala VIP'];
const readPartners=():Partner[]=>{const r=db.prepare("SELECT value FROM settings WHERE key='partners'").get() as any;
 if(r){try{const a=JSON.parse(r.value);if(Array.isArray(a))return a.map((p:any)=>({name:S(p?.name,80),mediaId:Number.isInteger(p?.mediaId)?p.mediaId:null})).filter((p:Partner)=>p.name)}catch{}}
 const legacy=Object.fromEntries((db.prepare("SELECT slot_id,asset_id FROM media_slots WHERE slot_id LIKE 'home.partners.%'").all() as any[]).map(x=>[Number(x.slot_id.split('.').pop()),x.asset_id]));
 return PARTNER_DEF.map((name,i)=>({name,mediaId:legacy[i+1]??null}))};
const IMG_ASSETS=()=>Object.fromEntries((db.prepare("SELECT id,path,thumb_path FROM media_assets WHERE kind='image'").all() as any[]).map(x=>[x.id,{id:x.id,path:x.path,thumb:x.thumb_path||null}]));
const publicPartners=()=>{const m=IMG_ASSETS();return readPartners().map(p=>({name:p.name,path:(p.mediaId&&m[p.mediaId]?.path)||null,thumb:(p.mediaId&&m[p.mediaId]?.thumb)||null}))};
app.get('/api/partners',async()=>publicPartners());
app.get('/api/admin/partners',async()=>{const m=IMG_ASSETS();return readPartners().map(p=>({name:p.name,media:(p.mediaId&&m[p.mediaId])||null}))});
app.put('/api/admin/partners',async(req,reply)=>{if(!requireAdmin(req,reply))return;const a=(req.body as any)?.partners;if(!Array.isArray(a)||a.length>24)return reply.code(400).send({error:'partners'});
 const out:Partner[]=[];
 for(const p of a){const name=S(p?.name,80);if(!name)return reply.code(400).send({error:'name'});
  const mid=p?.mediaId==null?null:Number(p.mediaId);if(mid!==null&&!(Number.isInteger(mid)&&db.prepare("SELECT 1 FROM media_assets WHERE id=? AND kind='image'").get(mid)))return reply.code(400).send({error:'media'});
  out.push({name,mediaId:mid})}
 db.prepare("INSERT INTO settings(key,value) VALUES('partners',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(out));rebuildMediaUsages();return {ok:true}});
/* ---- Home hero video (admin « Photos et vidéos du site », split.production / split.media cards): an optional YouTube
   link per side, played automatically (muted, looped) on the home screen instead of the photo. Stored in settings. ---- */
const YT_RE=/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
const ytOk=(u:string)=>YT_RE.test(u)||/^[A-Za-z0-9_-]{11}$/.test(u);
const readHero=()=>{const g=getS(['hero.media.youtube','hero.production.youtube']),ok=(k:string)=>(g[k]&&ytOk(g[k])?g[k]:null);return {media:ok('hero.media.youtube'),production:ok('hero.production.youtube')}};
app.get('/api/hero',async()=>readHero());
app.get('/api/admin/hero',async()=>readHero());
app.put('/api/admin/hero',async(req,reply)=>{if(!requireAdmin(req,reply))return;const b=(req.body??{}) as any,side=b.side==='media'?'media':b.side==='production'?'production':null;if(!side)return reply.code(400).send({error:'side'});
 const url=S(b.url,300);if(url&&!ytOk(url))return reply.code(400).send({error:'url'});
 db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(`hero.${side}.youtube`,url);return {ok:true,...readHero()}});
/* ---- Index des usages des médias (lot 2) : emplacements, contenus (couverture + corps HTML), réglages et partenaires.
   Reconstruit après chaque écriture d'administration et au démarrage ; sert la fiche fichier (« Utilisé dans ») et
   la suppression protégée. ---- */
function rebuildMediaUsages(){
 const now=nowIso(),rows=new Map<string,any>();
 const add=(assetId:number|null|undefined,refType:string,refId:number|null,refKey:string,refField:string,label:string|null,url:string|null)=>{
  if(!assetId)return;const k=[assetId,refType,refKey,refField].join('|');if(!rows.has(k))rows.set(k,{assetId,refType,refId,refKey,refField,label,url})};
 const byPath=new Map((db.prepare('SELECT id,path FROM media_assets').all() as any[]).map(r=>[r.path,Number(r.id)]));
 const slotDefs=new Map(SLOTS.map(s=>[s.id,s]));
 for(const s of db.prepare('SELECT slot_id,asset_id,page FROM media_slots').all() as any[]){
  const d=slotDefs.get(s.slot_id);add(s.asset_id,'slot',null,s.slot_id,'slot_id',d?.label||s.slot_id,'/admin#pages/'+slotPageOf(s.page||(d?.page||'')))}
 for(const it of db.prepare('SELECT id,type,slug,media_id,live_media_id,data,live_data FROM items').all() as any[]){
  const label=itemLabel(it.type,safeParse(it.data));
  if(it.media_id)add(it.media_id,'item',it.id,String(it.id),'media_id',label,'/admin#item/'+it.type+'/'+it.id);
  if(it.live_media_id&&it.live_media_id!==it.media_id)add(it.live_media_id,'item',it.id,String(it.id),'live_media_id',label,'/admin#item/'+it.type+'/'+it.id);
  for(const json of [it.data,it.live_data]){if(!json)continue;const txt=String(json);
   for(const m of txt.matchAll(/data-media-id[^0-9]{0,4}(\d+)/g))add(Number(m[1]),'item',it.id,String(it.id),'body',label,'/admin#item/'+it.type+'/'+it.id);
   for(const m of txt.matchAll(/\/uploads\/[A-Za-z0-9._-]+/g)){const aid=byPath.get(m[0]);if(aid)add(aid,'item',it.id,String(it.id),'body',label,'/admin#item/'+it.type+'/'+it.id)}
  }
 }
 for(const s of db.prepare('SELECT key,value FROM settings').all() as any[]){
  if(!s.value)continue;
  if(s.key==='partners'){try{for(const p of JSON.parse(s.value)){if(p?.mediaId)add(Number(p.mediaId),'setting',null,'partners','mediaId','Partenaire · '+(p.name||''),'/admin#settings/pt')}}catch{}}
  for(const m of String(s.value).matchAll(/\/uploads\/[A-Za-z0-9._-]+/g)){const aid=byPath.get(m[0]);if(aid)add(aid,'setting',null,s.key,'value','Réglage · '+s.key,'/admin#settings/'+(s.key==='production_content'?'cr':s.key==='partners'?'pt':'s'))}
 }
 db.transaction(()=>{db.prepare('DELETE FROM media_usages').run();const ins=db.prepare('INSERT OR REPLACE INTO media_usages(asset_id,ref_type,ref_id,ref_key,ref_field,label,url,updated_at) VALUES(?,?,?,?,?,?,?,?)');for(const r of rows.values())ins.run(r.assetId,r.refType,r.refId,r.refKey,r.refField,r.label,r.url,now)})();
}
/* Rebuild the usage index after every administration write (content, slots, settings, partners, media, accounts). */
app.addHook('onResponse',async(req)=>{const p=pathname(req.url);if(req.method==='GET'||req.method==='HEAD'||!p.startsWith('/api/admin/')||p==='/api/admin/login'||p==='/api/admin/recover')return;try{rebuildMediaUsages()}catch(e){req.log.error(e,'rebuild media usages failed')}});

/* ---- Pages du site (lot 1): the 15 public pages + « Menu du site », their slots, editable texts and related contents. ---- */
const PAGE_META:[string,string,string][]=[
 ['home','Accueil','Home'],['production','Créatifs','Creatives'],['services','Services médias','Media services'],['media','Média','Media'],['about','À propos','About'],
 ['news','Actualités','News'],['events','Événements','Events'],['podcasts','Podcasts','Podcasts'],['team','Équipe','Team'],['radio','Programmes','Programmes'],
 ['tv','Émissions','Shows'],['contact','Contact','Contact'],['quote','Devis','Quote'],['policy','Politique éditoriale','Editorial policy'],['music','Musique','Music'],
 ['menu','Menu du site','Site menu']];
const slotPageOf=(page:string)=>page==='split'?'home':page;
const visibleSlots=()=>SLOTS.filter(x=>x.id!=='home.hero.video'&&x.id!=='home.hero.still');
const slotMediaMap=()=>Object.fromEntries(slotRows().map(r=>[r.slot_id,{id:r.mid,path:r.path,thumb:r.thumb_path||null,credit:r.credit||''}]));
function pagesData(){
 const map=slotMediaMap(),vis=visibleSlots(),prod=prodContent(),pol=readPolicy(),prices=readPrices(),partners=readPartners(),st=getS(PUB);
 const count=(t:string)=>{const r=db.prepare('SELECT COUNT(*) n,COALESCE(SUM(CASE WHEN live_at IS NOT NULL THEN 1 ELSE 0 END),0) p FROM items WHERE type=?').get(t) as any;return {total:Number(r.n),published:Number(r.p)}};
 const gSettings={label:'Coordonnées et réseaux',tab:'s',...(()=>{const f=['email','phone','whatsapp','facebook','instagram','youtube','tiktok'].filter(k=>st[k]).length;return {state:f===7?'ok':f?'partial':'todo',detail:`${f}/7 coordonnées et réseaux renseignés`}})()};
 const gPrices={label:'Tarifs des services',tab:'p',...(()=>{const c=PRICE_IDS.filter(id=>Array.isArray((prices as any)[id])&&(prices as any)[id].length===5).length;return {state:c===5?'ok':c?'partial':'todo',detail:`${c}/5 catégories de tarifs`}})()};
 const gPolicy={label:'Politique éditoriale',tab:'pe',state:(pol.published?'ok':(pol.fr.trim()||pol.en.trim())?'partial':'todo') as string,detail:pol.published?(pol.fr.trim()||pol.en.trim()?'Publiée':'Publiée (vide)'):(pol.fr.trim()||pol.en.trim()?'Brouillon non publié':'Vide')};
 const gProd={label:'Textes de la page Créatifs',tab:'cr',state:'ok',detail:`${Object.keys(prod).length} champ(s) personnalisé(s) · textes par défaut du site sinon`};
 const gPartners={label:'Partenaires',tab:'pt',state:partners.some(p=>p.mediaId)?'ok':partners.length?'partial':'todo',detail:`${partners.filter(p=>p.mediaId).length} logo(s) / ${partners.length} partenaire(s)`};
 const gContent=(type:string,label:string)=>{const c=count(type);return {label,tab:type,state:c.published>0?'ok':c.total?'partial':'todo',detail:c.total?`${c.published} publié(s) / ${c.total} fiche(s)`:'Aucun contenu'}};
 const groups=(key:string):{label:string;tab:string;state:string;detail:string}[]=>{
  if(key==='home')return [gSettings,gPartners];
  if(key==='production')return [gProd];
  if(key==='services')return [gPrices];
  if(key==='media')return [gContent('shows','Émissions'),gContent('radio','Programmes'),gContent('podcasts','Podcasts'),gContent('team','Équipe'),gContent('stats','Chiffres')];
  if(key==='about')return [gContent('team','Équipe'),gSettings];
  if(key==='news')return [gContent('news','Articles')];
  if(key==='events')return [gContent('events','Événements')];
  if(key==='podcasts')return [gContent('podcasts','Podcasts')];
  if(key==='team')return [gContent('team','Équipe')];
  if(key==='radio')return [gContent('radio','Programmes')];
  if(key==='tv')return [gContent('shows','Émissions')];
  if(key==='contact')return [gSettings];
  if(key==='quote')return [gPrices,gSettings];
  if(key==='policy')return [gPolicy];
  if(key==='music')return [{label:'Page Musique',tab:'',state:'todo',detail:'Page réservée à une prochaine phase, aucun contenu éditable'}];
  return [];
 };
 const pages=PAGE_META.map(([key,fr,en])=>{
  const list=key==='menu'?vis.filter(x=>x.page==='menu'):vis.filter(x=>slotPageOf(x.page)===key);
  const slots=list.map(x=>({id:x.id,label:x.label,page:x.page,media:map[x.id]||null}));
  const shared:any[]=key==='production'?vis.filter(x=>x.id==='split.production').map(x=>({id:x.id,label:x.label,media:map[x.id]||null})):key==='media'?vis.filter(x=>x.id==='split.media').map(x=>({id:x.id,label:x.label,media:map[x.id]||null})):[];
  const gr=groups(key),missing=gr.filter(x=>x.state==='todo').length,partial=gr.filter(x=>x.state==='partial').length;
  return {key,label:fr,fr,en,urlFr:key==='menu'?'/fr':pagePath(key as any,'fr'),urlEn:key==='menu'?'/en':pagePath(key as any,'en'),
   slotsTotal:slots.length,slotsFilled:slots.filter(s=>s.media).length,slots,sharedSlots:shared,
   texts:{groups:gr,missing,partial,ok:gr.length-missing-partial},related:key==='menu'||key==='music'?[]:gr.map(x=>({label:x.label,tab:x.tab,count:x.detail}))};
 });
 const filled=vis.filter(x=>map[x.id]).length;
 return {pages,totalSlots:vis.length,filledSlots:filled};
}
app.get('/api/admin/pages',async(req,reply)=>{if(!requireAdmin(req,reply))return;return pagesData()});

/* ---- Dashboard overview (admin « Tableau de bord »): every count the dashboard shows, in one request. ---- */
app.get('/api/admin/overview',async(req)=>{
 const u=userOf(req)!,admin=u.role==='admin';
 const cfg=['news','events','podcasts','team','stats','shows','radio'];
 /* Intern: only their own items and published snapshots (never another person's drafts or private data). */
 const items=Object.fromEntries(cfg.map(t=>{const r=(admin?db.prepare('SELECT COUNT(*) n,COALESCE(SUM(CASE WHEN live_at IS NOT NULL THEN 1 ELSE 0 END),0) p FROM items WHERE type=?').get(t):db.prepare('SELECT COUNT(*) n,COALESCE(SUM(CASE WHEN live_at IS NOT NULL THEN 1 ELSE 0 END),0) p FROM items WHERE type=? AND (created_by=? OR live_at IS NOT NULL)').get(t,u.id)) as any;return [t,{total:r.n,published:r.p}]}));
 const qs=admin?(db.prepare('SELECT * FROM quotes ORDER BY created_at DESC,id DESC').all() as any[]):[];
 const ms=admin?(db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC,id DESC').all() as any[]):[];
 const used=SLOTS.filter(x=>x.id!=='home.hero.video'&&x.id!=='home.hero.still');
 const filled=new Set(slotRows().map(r=>r.slot_id));
 const partners=readPartners(),assets=IMG_ASSETS();
 const st=getS(PUB),PUBL:Record<string,string>={email:'E-mail',phone:'Téléphone',whatsapp:'WhatsApp',facebook:'Facebook',instagram:'Instagram',youtube:'YouTube',tiktok:'TikTok'};
 const prow=admin?db.prepare("SELECT id,type,slug,submitted_at,updated_at,created_by,data FROM items WHERE status='pending' ORDER BY submitted_at ASC,id ASC").all():db.prepare("SELECT id,type,slug,submitted_at,updated_at,created_by,data FROM items WHERE status='pending' AND created_by=? ORDER BY submitted_at ASC,id ASC").all(u.id);
 const pending=(prow as any[]).map(r=>{const d=safeParse(r.data);return {id:r.id,type:r.type,slug:r.slug,label:itemLabel(r.type,d),submitted_at:r.submitted_at||r.updated_at,created_by:r.created_by,author:displayName(userById(r.created_by))}});
 const act=(admin?db.prepare('SELECT id,user_email,action,entity_type,entity_id,label,created_at FROM activity_log ORDER BY created_at DESC,id DESC LIMIT 8').all():db.prepare('SELECT id,user_email,action,entity_type,entity_id,label,created_at FROM activity_log WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 8').all(u.id)) as any[];
 /* The default author row (team / redaction-ictrtv) is technical, never a draft to resume in the dashboard. */
 const dScope="NOT (type='team' AND slug='redaction-ictrtv') AND status IN ('draft','changes')";
 const drow=(admin?db.prepare(`SELECT id,type,slug,status,updated_at,data FROM items WHERE ${dScope} ORDER BY updated_at DESC,id DESC LIMIT 6`).all():db.prepare(`SELECT id,type,slug,status,updated_at,data FROM items WHERE created_by=? AND ${dScope} ORDER BY updated_at DESC,id DESC LIMIT 6`).all(u.id)) as any[];
 const drafts=drow.map(r=>({id:r.id,type:r.type,slug:r.slug,status:r.status,label:itemLabel(r.type,safeParse(r.data)),updated_at:r.updated_at||null}));
 const sMap=slotMediaMap();
 const slotsByPage=PAGE_META.map(([k,label])=>{const list=visibleSlots().filter(x=>slotPageOf(x.page)===k);return {key:k,label,total:list.length,filled:list.filter(x=>sMap[x.id]).length}});
 const mediaRows=db.prepare("SELECT id,kind,path,title,alt_fr,credit,clean_version FROM media_assets WHERE kind='image'").all() as any[];
 const media={total:mediaRows.length,missingAlt:mediaRows.filter(m=>!(String(m.alt_fr||'').trim())&&!(String(m.title||'').trim())).length,uncleaned:mediaRows.filter(m=>!m.clean_version).length};
 /* News magazine stats (published snapshots only): pinned flags, total views and most-read articles. */
 const newsTop=(db.prepare("SELECT i.id,i.slug,i.live_data data,COALESCE(v.views,0) views FROM items i LEFT JOIN news_views v ON v.item_id=i.id WHERE i.type='news' AND i.live_at IS NOT NULL ORDER BY views DESC,i.live_date DESC,i.id DESC").all() as any[])
  .map(r=>({id:r.id,slug:r.slug,label:itemLabel('news',safeParse(r.data)),views:Number(r.views||0)}));
 const newsFlags=db.prepare("SELECT COALESCE(SUM(CASE WHEN json_extract(live_data,'$.featured')=1 THEN 1 ELSE 0 END),0) featured,COALESCE(SUM(CASE WHEN json_extract(live_data,'$.photo')=1 THEN 1 ELSE 0 END),0) photo FROM items WHERE type='news' AND live_at IS NOT NULL").get() as any;
 const news={featured:Number(newsFlags?.featured||0),photo:Number(newsFlags?.photo||0),views:newsTop.reduce((s,x)=>s+x.views,0),top:newsTop.filter(x=>x.views>0).slice(0,4)};
 /* Espace équipe (v1.5) : mes tâches ouvertes + projets actifs, pour les cartes du tableau de bord. */
 const todayD=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala'}).format(new Date());
 const myTaskRows=db.prepare("SELECT id,title,status,priority,due_date FROM tasks WHERE assignee_id=? AND status<>'done' ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,due_date ASC,id DESC LIMIT 6").all(u.id) as any[];
 const myTasks={open:Number((db.prepare("SELECT COUNT(*) n FROM tasks WHERE assignee_id=? AND status<>'done'").get(u.id) as any)?.n||0),list:myTaskRows.map(r=>({id:r.id,title:r.title,status:r.status,priority:r.priority,dueDate:r.due_date||null,overdue:!!r.due_date&&r.due_date<todayD}))};
 const projectsActive=Number((db.prepare("SELECT COUNT(*) n FROM projects WHERE status='active'").get() as any)?.n||0);
 /* Tableau de bord v1.8 (janvier 2027) : série d'activité sur 60 jours (points et membres actifs par jour, heure de
    Douala) pour le graphique de l'en-tête, et file des tâches à échéance proche ou dépassée (équipe pour la direction,
    ses propres tâches pour un compte stagiaire). */
 const shiftDay=(s:string,n:number)=>{const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const fromD=shiftDay(todayD,-59);
 const seriesRows=(admin?db.prepare('SELECT day,COALESCE(SUM(weight),0) pts,COUNT(DISTINCT user_id) users FROM contributions WHERE day>=? AND day<=? GROUP BY day').all(fromD,todayD):db.prepare('SELECT day,COALESCE(SUM(weight),0) pts,COUNT(DISTINCT user_id) users FROM contributions WHERE user_id=? AND day>=? AND day<=? GROUP BY day').all(u.id,fromD,todayD)) as any[];
 const seriesMap=new Map(seriesRows.map(r=>[String(r.day),{points:Number(r.pts||0),users:Number(r.users||0)}]));
 const activitySeries=Array.from({length:60},(_,i)=>{const day=shiftDay(todayD,-59+i),x=seriesMap.get(day);return {day,points:x?.points||0,users:x?.users||0}});
 const tqCols="t.id,t.title,t.status,t.priority,t.due_date,a.email,a.display_name";
 const tqFrom=" FROM tasks t LEFT JOIN admin_users a ON a.id=t.assignee_id WHERE t.status<>'done' AND t.due_date IS NOT NULL AND t.due_date<=?";
 const tqRows=(admin?db.prepare('SELECT '+tqCols+tqFrom+' ORDER BY t.due_date ASC, t.id DESC LIMIT 6').all(todayD):db.prepare('SELECT '+tqCols+tqFrom.replace('WHERE','WHERE t.assignee_id=? AND')+' ORDER BY t.due_date ASC, t.id DESC LIMIT 6').all(u.id,todayD)) as any[];
 const tqWhere=admin?"FROM tasks WHERE status<>'done'":"FROM tasks WHERE status<>'done' AND assignee_id=?";
 const tqAgg=(admin?db.prepare(`SELECT COUNT(*) open,COALESCE(SUM(CASE WHEN due_date IS NOT NULL AND due_date<? THEN 1 ELSE 0 END),0) overdue,COALESCE(SUM(CASE WHEN due_date=? THEN 1 ELSE 0 END),0) today ${tqWhere}`).get(todayD,todayD):db.prepare(`SELECT COUNT(*) open,COALESCE(SUM(CASE WHEN due_date IS NOT NULL AND due_date<? THEN 1 ELSE 0 END),0) overdue,COALESCE(SUM(CASE WHEN due_date=? THEN 1 ELSE 0 END),0) today ${tqWhere}`).get(todayD,todayD,u.id)) as any;
 const taskOverview={open:Number(tqAgg?.open||0),overdue:Number(tqAgg?.overdue||0),today:Number(tqAgg?.today||0),
  list:tqRows.map(r=>({id:r.id,title:r.title,status:r.status,priority:r.priority,dueDate:r.due_date||null,assignee:r.email?displayName({email:r.email,display_name:r.display_name}):null,overdue:!!r.due_date&&r.due_date<todayD}))};
 return {role:u.role,activitySeries,taskOverview,quotes:{total:qs.length,pending:qs.filter(q=>q.status==='pending').length,recent:qs.slice(0,5).map(q=>({id:q.id,full_name:q.full_name,service:q.service||'',event_type:q.event_type,event_date:q.event_date,status:q.status,created_at:q.created_at}))},
  messages:{total:ms.length,unhandled:ms.filter(m=>!m.handled_at).length,recent:ms.slice(0,4).map(m=>({id:m.id,name:m.name,subject:m.subject,created_at:m.created_at,handled:!!m.handled_at}))},
  items,slots:{used:used.length,filled:used.filter(x=>filled.has(x.id)).length},slotsByPage,
  partners:{total:partners.length,withLogo:partners.filter(p=>p.mediaId&&assets[p.mediaId]).length},
  settings:{missing:admin?Object.keys(PUBL).filter(k=>!st[k]).map(k=>PUBL[k]):[]},
  pending,activity:act,drafts,media,news,tasks:myTasks,projects:{active:projectsActive},...presenceOverview(u.id)}});
const seo=await import('./seo');
app.get('/robots.txt',async(_q,reply)=>reply.type('text/plain').send(NOINDEX?`User-agent: *\nDisallow: /\n`:`User-agent: *\nAllow: /\nAllow: /assets/\nAllow: /uploads/\nDisallow: /admin\nDisallow: /api/\nSitemap: ${seo.SITE}/sitemap.xml\nSitemap: ${seo.SITE}/news-sitemap.xml\n`));
app.get('/sitemap.xml',async(_q,reply)=>reply.type('application/xml').send(seo.sitemap()));
app.get('/news-sitemap.xml',async(_q,reply)=>reply.type('application/xml').send(seo.newsSitemap()));
app.get('/fr/rss.xml',async(_q,reply)=>reply.type('application/rss+xml; charset=utf-8').send(seo.rss('fr')));
app.get('/en/rss.xml',async(_q,reply)=>reply.type('application/rss+xml; charset=utf-8').send(seo.rss('en')));
/* dist/index.html is read again whenever a rebuild changes it: a running server must never keep pointing at
   script files that `npm run build` has replaced (that showed a blank page until restart). The main CSS file
   is inlined in the page (no render-blocking stylesheet request; CSP allows inline styles). */
const IDX=join(rp('dist'),'index.html');let idxAt=0,idxHtml='';
const index=()=>{try{const t=statSync(IDX).mtimeMs;if(t!==idxAt){let html=readFileSync(IDX,'utf8');
 const m=html.match(/<link rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>/);
 if(m&&m[1].startsWith('/assets/')){try{const css=readFileSync(join(DIST,m[1].slice(1)),'utf8').replace(/<\/style/gi,'<\\/style');html=html.replace(m[0],()=>`<style>${css}</style>`)}catch{}}
 idxHtml=html;idxAt=t;pageCache.clear()}}catch{}return idxHtml};
/* Boot data: the exact data each public page needs for its first render, injected in #ict-init (JSON, not executable). */
const chapterData=()=>{const byId=(a:any[])=>[...a].sort((x,y)=>x.id-y.id);
 return {shows:publicItems('shows'),radio:byId(publicItems('radio')),news:publicItems('news'),events:publicItems('events'),podcasts:publicItems('podcasts'),team:byId(publicItems('team')),stats:byId(publicItems('stats'))}};
/* Boot settings exclude the contact e-mail (never in #ict-init): the contact/home pages receive it in a <meta> tag
   outside #ict-init, read by src/boot.ts on the client so server HTML and hydration stay identical. */
const BOOT_PUB=PUB.filter(k=>k!=='email');
const contactEmail=()=>getS(['email']).email||'';
const escAttr=(s:string)=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
/* Cached pages that list events expire at the next event time as well (an event never stays "upcoming" once past). */
const entryExpiry=(b:Boot,at:number)=>{let min=Infinity;for(const e of [...(b.items?.events||[]),...(b.chapters?.events||[])]){if(!e.date)continue;const t=Date.parse(e.date);if(!Number.isNaN(t)&&t>=at&&t<min)min=t}return Math.min(at+PAGE_CACHE_TTL,min)};
/* Slim news list for the list, related links and author page: the heavy body/SEO/sources fields stay out of #ict-init
   (the article page itself embeds its full `item`; reading time is precomputed in `reading`). */
const newsIndex=()=>publicItems('news').map((it:any)=>({...it,data:{...it.data,body:undefined,body_format:undefined,sources:undefined,seo_title:undefined,seo_description:undefined}}));
const bootFor=(url:string):Boot=>{
 const p=url.split('?')[0],now=Date.now(),slots=publicSlots(),pol=readPolicy();
 const b:Boot={path:p,now,year:Number(new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Douala',year:'numeric'}).format(now)),slots,settings:getS(BOOT_PUB),flags:{policy:{fr:!!(pol.published&&pol.fr.trim()),en:!!(pol.published&&pol.en.trim())}}};
 if(GA_ID)b.ga=GA_ID;
 const pn=p.replace(/\/+$/,'')||'/';
 const am=pn.match(/^\/(fr|en)\/(?:auteurs|authors)\/([^/]+)$/);
 if(am){const slug=decodeURIComponent(am[2]);if(authorHasArticles(slug)){const author=getAuthor(slug),items=newsIndex().filter((it:any)=>it.author?.slug===slug);if(author&&items.length){b.authorPage={author,items} as any;return b}}b.notFound=true;return b}
 const r=resolve(pn);if(!r){b.notFound=true;return b}
 const {key,rest}=r;
 if(key==='policy'){const text=policyFor(r.lang);if(!text){b.notFound=true;return b}b.policyPage={lang:r.lang,text};return b}
 if(rest){
  /* EN detail pages exist only when the English version is complete (FR required, EN optional — decision § 13). */
  const enMissing=(it:any,fields:string[])=>r.lang==='en'&&it&&!hasTranslation(it.data,fields,'en');
  if(key==='news'){const it=publicItem('news',rest);if(it&&!enMissing(it,['title','body'])){b.item=it as any;b.items={news:newsIndex() as any}}else b.notFound=true}
  else if(key==='events'){const it=publicItem('events',rest);if(it&&!enMissing(it,['title','description']))b.item=it as any;else b.notFound=true}
  else if(key==='tv'){const shows=publicItems('shows');b.items={shows:shows as any};const sh=shows.find((s:any)=>s.slug===rest);if(!sh||enMissing(sh,['name','description']))b.notFound=true}
  else if(key==='production'){b.prod=prodContent();if(!prodServiceExists(rest))b.notFound=true}
  return b;
 }
 if(key==='home'){b.hero=readHero();b.partners=publicPartners()}
 else if(key==='production'){b.prod=prodContent();b.prices=readPrices()}
 else if(key==='services')b.prices=readPrices();
 else if(key==='media')b.chapters={...chapterData(),slots} as any;
 else if(key==='news')b.items={news:newsIndex() as any,shows:publicItems('shows') as any};
 else if(key==='events')b.items={events:publicItems('events') as any};
 else if(key==='podcasts')b.items={podcasts:publicItems('podcasts') as any};
 else if(key==='team')b.items={team:publicItems('team') as any};
 else if(key==='tv')b.items={shows:publicItems('shows') as any};
 else if(key==='radio')b.items={radio:publicItems('radio') as any};
 else if(key==='quote')b.prod=prodContent();
 return b};
/* True when the Créatifs service exists (same rule as seo.head, which returns 404 otherwise). */
const prodServiceExists=(slug:string)=>buildProdContent(prodOverridesFrom(db)).services.some((x:any)=>x.id===slug);
/* Optional server renderer (dist/server/entry-server.js, built by `npm run build`). Without it the server still
   sends the SPA shell (plus its boot data) like before. */
let ssrRender:((url:string,boot:Boot)=>string)|null=null;
if(seo.hasDist){const f=join(DIST,'server','entry-server.js');
 if(existsSync(f)){try{const m:any=await import(pathToFileURL(f).href);if(typeof m.render==='function')ssrRender=m.render}catch(e){app.log.error(e,'ssr bundle load failed')}}}
const jsonSafe=(o:unknown)=>JSON.stringify(o).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const entryOf=(html:string,expiresAt=Infinity):PageEntry=>{const buf=Buffer.from(html,'utf8'),at=Date.now();
 return {html,etag:'"'+createHash('sha1').update(buf).digest('base64url')+'"',br:brotliCompressSync(buf,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}),gz:gzipSync(buf,{level:6}),at,expiresAt}};
const acceptsEnc=(req:any,e:string)=>new RegExp('(^|,)\\s*'+e+'\\s*(;|,|$)','i').test(String(req.headers['accept-encoding']||''));
const sendEntry=(req:any,reply:any,entry:PageEntry,status:number)=>{
 const inm=String(req.headers['if-none-match']||'').split(',').map(s=>s.trim().replace(/^W\//,''));
 reply.header('Cache-Control','no-cache').header('Vary','Accept-Encoding').header('ETag',entry.etag);
 if(inm.includes(entry.etag))return reply.code(304).send();
 reply.type('text/html; charset=utf-8');
 if(acceptsEnc(req,'br')){reply.header('Content-Encoding','br');return reply.code(status).send(entry.br)}
 if(acceptsEnc(req,'gzip')){reply.header('Content-Encoding','gzip');return reply.code(status).send(entry.gz)}
 return reply.code(status).send(entry.html)};
const buildPage=(idx:string,h:{html:string;lang:string},inner:string,init:string,extraHead='')=>idx.replace('<title>ICT.RTV</title>',()=>extraHead+h.html).replace('<html lang="fr">',`<html lang="${h.lang}">`).replace('<div id="root"></div>',()=>inner+init);
/* Built files: compressed copies (.br/.gz from scripts/precompress.mjs) when the browser accepts them; hashed files in
   /assets/ never change, so browsers keep them for a year; everything else is checked again on each visit. */
if(seo.hasDist)await app.register(fstatic,{root:rp('dist'),prefix:'/',index:false,decorateReply:false,wildcard:false,preCompressed:true,cacheControl:false,
 setHeaders:(res,p)=>res.header('Cache-Control',/[\\/]assets[\\/]/.test(p)?'public, max-age=31536000, immutable':'public, max-age=3600')});
app.setNotFoundHandler(async(req,reply)=>{const u=req.url.split('?')[0];
 if(u.startsWith('/api/')||u.startsWith('/uploads/'))return reply.code(404).send({error:'notfound'});
 if(!seo.hasDist)return reply.code(404).type('text/plain').send('Run "npm run build" first.');
 if(u==='/')return reply.redirect('/'+(String(req.headers['accept-language']||'').toLowerCase().startsWith('fr')?'fr':'en'));
 const h=seo.head(req.url);
 if(h.redirect)return reply.redirect(h.redirect,302);
 if(!ssrRender||(h.status!==200&&h.status!==404)||u.startsWith('/admin')){
  /* Admin, unknown paths and 404 pages stay client-only; the JSON data block still avoids the /api/slots call. */
  const init=`<script id="ict-init" type="application/json">${jsonSafe({slots:publicSlots()})}</script>`;
  const robots=NOINDEX&&!h.html.includes('name="robots"')?'<meta name="robots" content="noindex,nofollow">':'';
  return sendEntry(req,reply,entryOf(buildPage(index(),h,'<div id="root"></div>',init,robots)),h.status)}
 const key=dataVer+'|'+req.url;let entry=pageCache.get(key),nowMs=Date.now();
 if(entry&&(nowMs-entry.at>PAGE_CACHE_TTL||nowMs>entry.expiresAt)){pageCache.delete(key);entry=undefined}
 if(!entry){
  try{const boot=bootFor(req.url),rKey=resolve(req.url.split('?')[0].replace(/\/$/,'')||'/')?.key,email=rKey==='home'||rKey==='contact'?contactEmail():'',builtAt=boot.now??Date.now();
   const renderBoot:Boot=email?{...boot,settings:{...(boot.settings||{}),email}}:boot;
   const appHtml=ssrRender(req.url,renderBoot);
   const init=`<script id="ict-init" type="application/json">${jsonSafe(boot)}</script>`;
   const meta=email?`<meta name="ict-contact-email" content="${escAttr(email)}">`:'';
   const robots=NOINDEX?'<meta name="robots" content="noindex,nofollow">':'';
   entry=entryOf(buildPage(index(),h,`<div id="root">${appHtml}</div>`,init,robots+meta),entryExpiry(boot,builtAt));
   if(pageCache.size>=PAGE_CACHE_MAX)pageCache.delete(pageCache.keys().next().value as string);
   pageCache.set(key,entry);
  }catch(e){req.log.error(e,'ssr render failed');
   const init=`<script id="ict-init" type="application/json">${jsonSafe({slots:publicSlots()})}</script>`;
   return sendEntry(req,reply,entryOf(buildPage(index(),h,'<div id="root"></div>',init)),h.status)}
 }
 return sendEntry(req,reply,entry,h.status)});
try{rebuildMediaUsages()}catch(e){app.log.error(e,'initial media usages rebuild failed')}
await app.listen({port:Number(process.env.PORT)||3001,host:process.env.HOST||'127.0.0.1'});
