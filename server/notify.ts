/* Notifications for new quote requests and contact messages.
   E-mail goes through SMTP (nodemailer) with credentials from the environment:
     SMTP_HOST, SMTP_PORT (default 587), SMTP_SECURE (true/false), SMTP_USER, SMTP_PASS,
     NOTIFY_FROM (default SMTP_USER), NOTIFY_TO (default: the admin setting notify_email).
   Optional WhatsApp message through CallMeBot: CALLMEBOT_PHONE, CALLMEBOT_APIKEY.
   Optional Discord notification for new quotes (devis): DISCORD_WEBHOOK_DEVIS or the server-side setting
   `discord_webhook_devis` (never exposed by the public settings API and never written to logs).
   Nothing is thrown back to the visitor: missing configuration skips silently (logged by the server). */
import nodemailer from 'nodemailer';import {db} from './db';

export type NotifyKind='quote'|'contact';
export type NotifyResult={ok:boolean;skipped?:boolean;error?:string};

const env=(k:string)=>String(process.env[k]||'').trim();
const S=(v:unknown,max=4000)=>String(v??'').trim().slice(0,max);
const setting=(k:string,max=200)=>{try{return S((db.prepare('SELECT value FROM settings WHERE key=?').get(k) as any)?.value,max)}catch{return ''}};
const site=()=>env('SITE_URL')||'https://ictuniversity.tv';
const when=(iso?:string|null)=>{if(!iso)return '';const d=new Date(iso);if(isNaN(d.getTime()))return iso;try{return d.toLocaleString('fr-FR',{timeZone:'Africa/Douala',dateStyle:'medium',timeStyle:'short'})}catch{return iso}};
const smtpReady=()=>!!(env('SMTP_HOST')&&env('SMTP_USER')&&env('SMTP_PASS'));
const recipient=()=>env('NOTIFY_TO')||setting('notify_email');
const callmebotReady=()=>!!(env('CALLMEBOT_PHONE')&&env('CALLMEBOT_APIKEY'));
/* Discord : seul un lien de webhook officiel est accepté (jamais renvoyé dans une erreur ni un journal). */
const webhookOk=(raw:string)=>!raw||/^(?:https:\/\/(?:discord(?:app)?\.com|canary\.discord\.com|ptb\.discord\.com)|https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+\/?$/.test(raw)?raw:'';
const discordDevis=()=>webhookOk(env('DISCORD_WEBHOOK_DEVIS'))||webhookOk(setting('discord_webhook_devis',300));
const WAYS:Record<string,string>={email:'E-mail',phone:'Appel téléphonique',whatsapp:'WhatsApp'};

type Message={subject:string;text:string;short:string;replyTo?:string};

function parseServices(raw:unknown):string[]{
 if(Array.isArray(raw))return raw.map(x=>String(x||'').trim()).filter(Boolean);
 try{const a=JSON.parse(String(raw||'[]'));return Array.isArray(a)?a.map(x=>String(x||'').trim()).filter(Boolean):[]}catch{return []}
}

function build(kind:NotifyKind,id:number):Message|null{
 if(kind==='quote'){
  const q=db.prepare('SELECT * FROM quotes WHERE id=?').get(id) as any;if(!q)return null;
  const services=parseServices(q.services);
  const lines=[
   ['Nom',q.full_name],['Téléphone',q.phone],['E-mail',q.email],
   ['Service',q.service],['Budget',q.budget],['Contact préféré',q.contact_method?WAYS[q.contact_method]||q.contact_method:''],
   ['Type d’événement',q.event_type],['Date de l’événement',q.event_date],['Lieu',q.location],
   ['Services (événement)',services.join(', ')],['Message',q.message],['Reçu le',when(q.created_at)],
  ].filter(([,v])=>v).map(([k,v])=>`${k} : ${v}`);
  const title=q.service||q.event_type||'demande';
  return {
   subject:`[ICT.RTV] Nouveau devis — ${S(q.full_name,120)}${q.service?' · '+S(q.service,120):''}`,
   text:`Nouvelle demande de devis reçue sur ${site()}\n\n${lines.join('\n')}\n\nÀ traiter dans l’administration : ${site()}/admin › Demandes › Devis`,
   short:`Nouveau devis ICT.RTV — ${S(q.full_name,120)}${q.phone?' · '+S(q.phone,40):''} — ${S(title,120)}. À traiter dans /admin › Demandes.`,
   replyTo:/^\S+@\S+\.\S+$/.test(String(q.email||''))?String(q.email):undefined,
  };
 }
 const c=db.prepare('SELECT * FROM contact_messages WHERE id=?').get(id) as any;if(!c)return null;
 const lines=[
  ['Nom',c.name],['E-mail',c.email],['Objet',c.subject],['Message',c.message],['Reçu le',when(c.created_at)],
 ].filter(([,v])=>v).map(([k,v])=>`${k} : ${v}`);
 return {
  subject:`[ICT.RTV] Nouveau message — ${S(c.subject,200)}`,
  text:`Nouveau message de contact reçu sur ${site()}\n\n${lines.join('\n')}\n\nÀ traiter dans l’administration : ${site()}/admin › Demandes › Messages`,
  short:`Nouveau message ICT.RTV — ${S(c.name,120)} — ${S(c.subject,200)}. À traiter dans /admin › Demandes.`,
  replyTo:/^\S+@\S+\.\S+$/.test(String(c.email||''))?String(c.email):undefined,
 };
}

let cachedKey='',cachedTransport:any=null;
function transport(){
 const port=Number(env('SMTP_PORT')||587),secure=env('SMTP_SECURE')==='true'||port===465;
 const key=[env('SMTP_HOST'),port,secure,env('SMTP_USER'),env('SMTP_PASS')].join('|');
 if(cachedTransport&&cachedKey===key)return cachedTransport;
 cachedTransport=nodemailer.createTransport({
  host:env('SMTP_HOST'),port,secure,
  auth:{user:env('SMTP_USER'),pass:env('SMTP_PASS')},
  connectionTimeout:12000,greetingTimeout:12000,socketTimeout:20000,
 });
 cachedKey=key;return cachedTransport;
}

async function sendMail(m:Message,to:string){
 const from=env('NOTIFY_FROM')||env('SMTP_USER');
 await transport().sendMail({from,to,subject:m.subject,text:m.text,replyTo:m.replyTo});
}

async function sendWhatsApp(text:string){
 const u=`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(env('CALLMEBOT_PHONE'))}&text=${encodeURIComponent(S(text,900))}&apikey=${encodeURIComponent(env('CALLMEBOT_APIKEY'))}`;
 const r=await fetch(u,{signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw new Error('CallMeBot HTTP '+r.status);
}

/* Discord embed for a new quote request (phone, e-mail and name are the visitor's own submission). */
function quoteEmbed(id:number){
 const q=db.prepare('SELECT * FROM quotes WHERE id=?').get(id) as any;if(!q)return null;
 const services=parseServices(q.services);
 const f=(name:string,value:unknown,inline=false)=>{const v=S(value,1024);return v?{name,value:v,inline}:null};
 const fields=[
  f('Nom',q.full_name),f('Téléphone',q.phone,true),f('E-mail',q.email,true),
  f('Service',q.service,true),f('Budget',q.budget,true),f('Contact préféré',q.contact_method?WAYS[q.contact_method]||q.contact_method:'',true),
  f('Type d’événement',q.event_type,true),f('Date de l’événement',q.event_date,true),f('Lieu',q.location,true),
  f('Services (événement)',services.join(', ')),f('Message',S(q.message,1000)),f('Reçu le',when(q.created_at),true),
 ].filter(Boolean);
 return {allowed_mentions:{parse:[]},embeds:[{
  title:S(`Nouvelle demande de devis — ${q.full_name}`,256),
  color:0x7a35d6,
  fields,
  footer:{text:'ICT.RTV · Demande de devis · ' + site().replace(/^https?:\/\//,'')},
  timestamp:(()=>{const d=new Date(q.created_at||Date.now());return isNaN(d.getTime())?new Date().toISOString():d.toISOString()})(),
 }]};
}

async function sendDiscord(webhook:string,payload:unknown){
 const r=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error('Discord HTTP '+r.status);
}

/* Fire-and-forget from the API routes: never blocks or fails the visitor's request. */
export async function sendNotification(kind:NotifyKind,id:number):Promise<NotifyResult>{
 let m:Message|null;try{m=build(kind,id)}catch(e){return {ok:false,error:(e as Error).message||'build failed'}}
 if(!m)return {ok:false,skipped:true,error:'not_found'};
 const emailOn=smtpReady()&&!!recipient(),waOn=callmebotReady(),dcOn=kind==='quote'&&!!discordDevis();
 if(!emailOn&&!waOn&&!dcOn)return {ok:false,skipped:true,error:'not_configured'};
 const errors:string[]=[];
 if(emailOn){try{await sendMail(m,recipient())}catch(e){errors.push('email: '+((e as Error).message||'failed'))}}
 if(waOn){try{await sendWhatsApp(m.short)}catch(e){errors.push('whatsapp: '+((e as Error).message||'failed'))}}
 if(dcOn){try{const p=quoteEmbed(id);if(p)await sendDiscord(discordDevis(),p)}catch(e){errors.push('discord: '+((e as Error).message||'failed'))}}
 return errors.length?{ok:false,error:errors.join('; ')}:{ok:true};
}

/* Admin settings: send a test e-mail to the configured recipient. */
export async function sendTestEmail(toOverride?:string):Promise<{ok:true;to:string}>{
 if(!smtpReady())throw new Error('SMTP non configuré : renseignez SMTP_HOST, SMTP_USER et SMTP_PASS dans les variables d’environnement.');
 const to=S(toOverride,200)||recipient();
 if(!to)throw new Error('Aucun destinataire : remplissez « E-mail de notification » ou la variable NOTIFY_TO.');
 await sendMail({subject:'[ICT.RTV] Test des notifications',text:`Ceci est un e-mail de test envoyé depuis l’administration de ${site()}.\n\nLes nouvelles demandes de devis et les messages de contact arriveront à cette adresse.`},to);
 return {ok:true,to};
}
