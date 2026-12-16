import {useRef,useState} from 'react';import type {Lang} from '../i18n/routes';import {CATS,PKGS,EXTRA} from '../data/services';
type Errs=Record<string,string>;type St='idle'|'busy'|'done'|'fail';
const T={en:{name:'Full name',phone:'Phone or WhatsApp number',email:'Email (optional)',type:'Event type',date:'Event date',loc:'Event location',svc:'Services requested',msg:'Additional requirements',send:'Send request',busy:'Sending…',req:'This field is required.',mail:'Enter a valid email address.',pick:'Choose at least one service.',ok:'Request received. We will contact you with a quotation.',fail:'Your request could not be sent. Check your connection and try again.',choose:'Choose…',
 cEmail:'Email',cSubj:'Subject',cMsg:'Message',cSend:'Send message',cOk:'Message received. Thank you.'},
fr:{name:'Nom complet',phone:'Téléphone ou numéro WhatsApp',email:'E-mail (facultatif)',type:'Type d’événement',date:'Date de l’événement',loc:'Lieu de l’événement',svc:'Services demandés',msg:'Besoins supplémentaires',send:'Envoyer la demande',busy:'Envoi en cours…',req:'Ce champ est obligatoire.',mail:'Saisissez une adresse e-mail valide.',pick:'Choisissez au moins un service.',ok:'Demande reçue. Nous vous contacterons avec un devis.',fail:'Votre demande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.',choose:'Choisir…',
 cEmail:'E-mail',cSubj:'Objet',cMsg:'Message',cSend:'Envoyer le message',cOk:'Message reçu. Merci.'}};
function F({id,label,err,children}:{id:string;label:string;err?:string;children:React.ReactNode}){
return <div className="f"><label htmlFor={id}>{label}</label>{children}{err&&<p id={id+'-e'} className="err" role="alert">{err}</p>}</div>}
const a=(id:string,e:Errs)=>({id,name:id,'aria-invalid':!!e[id],'aria-describedby':e[id]?id+'-e':undefined});
function useSend(url:string){const [st,setSt]=useState<St>('idle'),key=useRef(crypto.randomUUID());
const send=async(body:object)=>{if(st==='busy'||st==='done')return;setSt('busy');
try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key.current},body:JSON.stringify(body)});setSt(r.ok?'done':'fail')}catch{setSt('fail')}};return {st,send}}
export function QuoteForm({lang}:{lang:Lang}){const t=T[lang],[e,setE]=useState<Errs>({}),{st,send}=useSend('/api/quotes');
const pre=new URLSearchParams(location.search).get('cat')||'';
const submit=(ev:React.FormEvent<HTMLFormElement>)=>{ev.preventDefault();const d=new FormData(ev.currentTarget),v=(k:string)=>String(d.get(k)||'').trim(),svc=d.getAll('services').map(String),er:Errs={};
for(const k of ['name','phone','type','date','loc'])if(!v(k))er[k]=t.req;
if(v('email')&&!/^\S+@\S+\.\S+$/.test(v('email')))er.email=t.mail;if(!svc.length)er.services=t.pick;
setE(er);if(!Object.keys(er).length)send({lang,fullName:v('name'),phone:v('phone'),email:v('email'),eventType:v('type'),eventDate:v('date'),location:v('loc'),services:svc,message:v('msg')})};
if(st==='done')return <p className="ok" role="status">{t.ok}</p>;
return(<form onSubmit={submit} noValidate className="form"><F id="name" label={t.name} err={e.name}><input {...a('name',e)} autoComplete="name"/></F>
<F id="phone" label={t.phone} err={e.phone}><input {...a('phone',e)} type="tel" autoComplete="tel"/></F>
<F id="email" label={t.email} err={e.email}><input {...a('email',e)} type="email" autoComplete="email"/></F>
<F id="type" label={t.type} err={e.type}><select {...a('type',e)} defaultValue={pre}><option value="">{t.choose}</option>{CATS.map(c=><option key={c.id} value={c.id}>{c[lang]}</option>)}</select></F>
<F id="date" label={t.date} err={e.date}><input {...a('date',e)} type="date"/></F>
<F id="loc" label={t.loc} err={e.loc}><input {...a('loc',e)}/></F>
<fieldset aria-describedby={e.services?'services-e':undefined}><legend>{t.svc}</legend>{[...PKGS[lang],...EXTRA[lang]].map((s,i)=><label key={i} className="chk"><input type="checkbox" name="services" value={s}/>{s}</label>)}{e.services&&<p id="services-e" className="err" role="alert">{e.services}</p>}</fieldset>
<F id="msg" label={t.msg}><textarea id="msg" name="msg" rows={4}/></F>
{st==='fail'&&<p className="err" role="alert">{t.fail}</p>}<button className="block btn" disabled={st==='busy'}>{st==='busy'?t.busy:t.send}</button></form>)}
export function ContactForm({lang}:{lang:Lang}){const t=T[lang],[e,setE]=useState<Errs>({}),{st,send}=useSend('/api/contact');
const submit=(ev:React.FormEvent<HTMLFormElement>)=>{ev.preventDefault();const d=new FormData(ev.currentTarget),v=(k:string)=>String(d.get(k)||'').trim(),er:Errs={};
for(const k of ['name','subject','message'])if(!v(k))er[k]=t.req;if(!v('email'))er.email=t.req;else if(!/^\S+@\S+\.\S+$/.test(v('email')))er.email=t.mail;
setE(er);if(!Object.keys(er).length)send({lang,name:v('name'),email:v('email'),subject:v('subject'),message:v('message')})};
if(st==='done')return <p className="ok" role="status">{t.cOk}</p>;
return(<form onSubmit={submit} noValidate className="form"><F id="name" label={t.name} err={e.name}><input {...a('name',e)} autoComplete="name"/></F>
<F id="email" label={t.cEmail} err={e.email}><input {...a('email',e)} type="email" autoComplete="email"/></F>
<F id="subject" label={t.cSubj} err={e.subject}><input {...a('subject',e)}/></F>
<F id="message" label={t.cMsg} err={e.message}><textarea {...a('message',e)} rows={5}/></F>
{st==='fail'&&<p className="err" role="alert">{t.fail}</p>}<button className="block btn" disabled={st==='busy'}>{st==='busy'?t.busy:t.cSend}</button></form>)}
