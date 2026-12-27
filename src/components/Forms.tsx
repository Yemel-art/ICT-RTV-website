import {useRef,useState} from 'react';import {useLocation} from 'react-router-dom';import type {Lang} from '../i18n/routes';import {CATS} from '../data/services';import {pick} from '../data/production';import {useProdContent,type ProdContent} from '../data/prodContent';
type Errs=Record<string,string>;type St='idle'|'busy'|'done'|'fail';
const T={en:{name:'Full name',phone:'Phone or WhatsApp number',email:'Email address',type:'Event type',date:'Event date',loc:'Event location',service:'Service required',budget:'Budget range',contact:'Preferred contact method',msg:'Project description',intro:'Tell us about your project. We will reply with a personalised quotation.',
 send:'Send request',busy:'Sending…',req:'This field is required.',mail:'Enter a valid email address.',pick:'Choose a service.',ok:'Request received. We will contact you with a quotation.',fail:'Your request could not be sent. Check your connection and try again.',choose:'Choose…',
 servicesGroup:'Services',packsGroup:'Creative packages',eventDetails:'Event details',budgets:['Under 50,000 XAF','50,000 – 150,000 XAF','150,000 – 300,000 XAF','300,000 – 500,000 XAF','500,000 – 1,000,000 XAF','Above 1,000,000 XAF','To be discussed'],ways:{email:'Email',phone:'Phone call',whatsapp:'WhatsApp'},
 cEmail:'Email',cSubj:'Subject',cMsg:'Message',cSend:'Send message',cOk:'Message received. Thank you.'},
fr:{name:'Nom complet',phone:'Téléphone ou numéro WhatsApp',email:'Adresse e-mail',type:'Type d’événement',date:'Date de l’événement',loc:'Lieu de l’événement',service:'Service requis',budget:'Budget envisagé',contact:'Méthode de contact préférée',msg:'Description du projet',intro:'Parlez-nous de votre projet. Nous vous répondrons avec un devis personnalisé.',
 send:'Envoyer la demande',busy:'Envoi en cours…',req:'Ce champ est obligatoire.',mail:'Saisissez une adresse e-mail valide.',pick:'Choisissez un service.',ok:'Demande reçue. Nous vous contacterons avec un devis.',fail:'Votre demande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.',choose:'Choisir…',
 servicesGroup:'Services',packsGroup:'Packs créatifs',eventDetails:'Détails de l’événement',budgets:['Moins de 50 000 XAF','50 000 – 150 000 XAF','150 000 – 300 000 XAF','300 000 – 500 000 XAF','500 000 – 1 000 000 XAF','Plus de 1 000 000 XAF','À discuter'],ways:{email:'E-mail',phone:'Appel téléphonique',whatsapp:'WhatsApp'},
 cEmail:'E-mail',cSubj:'Objet',cMsg:'Message',cSend:'Envoyer le message',cOk:'Message reçu. Merci.'}};
const EV='EVENT COVERAGE',CM='COMMUNITY MANAGEMENT';
/* Choices use stable keys (SVC:<id>, EV, CM, CUSTOM, PACK:<id>); on submit the readable English title is sent. */
const SVC_OPTS=(c:ProdContent,l:Lang)=>[
 {value:'SVC:'+c.services[0].id,label:pick(c.services[0].title,l)},
 {value:'EV',label:pick({en:'Event Coverage',fr:'Couverture d’événements'},l)},
 {value:'SVC:'+c.services[1].id,label:pick(c.services[1].title,l)},
 {value:'CM',label:pick({en:'Community Management',fr:'Gestion de communauté (community management)'},l)},
 {value:'SVC:'+c.services[2].id,label:pick(c.services[2].title,l)},
 {value:'SVC:'+c.services[3].id,label:pick(c.services[3].title,l)},
 {value:'SVC:'+c.services[4].id,label:pick(c.services[4].title,l)},
 {value:'CUSTOM',label:pick(c.custom.title,l)},
];
function serviceLabel(key:string,c:ProdContent){
 if(key==='EV')return EV;if(key==='CM')return CM;if(key==='CUSTOM')return pick(c.custom.title,'en');
 const id=key.replace(/^(SVC|PACK):/,'');
 if(key.startsWith('SVC:')){const s=c.services.find(x=>x.id===id);return s?pick(s.title,'en'):''}
 if(key.startsWith('PACK:')){const p=c.packs.find(x=>x.id===id);return p?pick(p.title,'en'):''}
 return '';
}
function F({id,label,err,children}:{id:string;label:string;err?:string;children:React.ReactNode}){
return <div className="f"><label htmlFor={id}>{label}</label>{children}{err&&<p id={id+'-e'} className="err" role="alert">{err}</p>}</div>}
const a=(id:string,e:Errs)=>({id,name:id,'aria-invalid':!!e[id],'aria-describedby':e[id]?id+'-e':undefined});
function useSend(url:string){const [st,setSt]=useState<St>('idle'),key=useRef(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():String(Math.random()));
const send=async(body:object)=>{if(st==='busy'||st==='done')return;setSt('busy');
try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key.current},body:JSON.stringify(body)});setSt(r.ok?'done':'fail')}catch{setSt('fail')}};return {st,send}}
export function QuoteForm({lang}:{lang:Lang}){const t=T[lang],[e,setE]=useState<Errs>({}),{st,send}=useSend('/api/quotes');
const c=useProdContent(lang);
/* Pre-fill from the Créatifs page links: ?cat=weddings (event coverage), ?service=… or ?pack=… */
const sp=new URLSearchParams(useLocation().search),cat=sp.get('cat')||'',catOk=CATS.some(x=>x.id===cat)?cat:'',qs=sp.get('service')||'',qp=sp.get('pack')||'';
const initSvc=()=>{if(catOk)return 'EV';if(qs==='event-coverage')return 'EV';if(qs==='community-management')return 'CM';if(qs==='custom')return 'CUSTOM';
 if(c.services.some(s=>s.id===qs))return 'SVC:'+qs;
 const p=c.packs.find(x=>x.id===qp||pick(x.title,'en')===qs||x.id===qs);if(p)return 'PACK:'+p.id;return ''};
const [service,setService]=useState(initSvc),isEv=service==='EV';
const submit=(ev:React.FormEvent<HTMLFormElement>)=>{ev.preventDefault();const d=new FormData(ev.currentTarget),v=(k:string)=>String(d.get(k)||'').trim(),er:Errs={};
for(const k of ['name','email','phone','msg'])if(!v(k))er[k]=t.req;
if(v('email')&&!/^\S+@\S+\.\S+$/.test(v('email')))er.email=t.mail;
const label=serviceLabel(service,c);if(!label)er.service=t.pick;
if(isEv)for(const k of ['type','date','loc'])if(!v(k))er[k]=t.req;
setE(er);if(Object.keys(er).length)return;
send({lang,fullName:v('name'),email:v('email'),phone:v('phone'),service:label,budget:v('budget'),contactMethod:v('contact')||'email',message:v('msg'),
 ...(isEv?{eventType:v('type'),eventDate:v('date'),location:v('loc'),services:[label]}:{})})};
if(st==='done')return <p className="ok" role="status">{t.ok}</p>;
return(<><p className="lead">{t.intro}</p><form onSubmit={submit} noValidate className="form quote-form">
<div className="fgrid">
<F id="name" label={t.name} err={e.name}><input {...a('name',e)} autoComplete="name" maxLength={120}/></F>
<F id="email" label={t.email} err={e.email}><input {...a('email',e)} type="email" autoComplete="email" maxLength={160}/></F>
<F id="phone" label={t.phone} err={e.phone}><input {...a('phone',e)} type="tel" autoComplete="tel" maxLength={40}/></F>
<F id="contact" label={t.contact}><select id="contact" name="contact" defaultValue="email">{Object.entries(t.ways).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></F>
<F id="service" label={t.service} err={e.service}><select {...a('service',e)} value={service} onChange={ev=>setService(ev.target.value)}><option value="">{t.choose}</option><optgroup label={t.servicesGroup}>{SVC_OPTS(c,lang).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</optgroup><optgroup label={t.packsGroup}>{c.packs.map(p=><option key={p.id} value={'PACK:'+p.id}>{pick(p.title,lang)}</option>)}</optgroup></select></F>
<F id="budget" label={t.budget}><select id="budget" name="budget" defaultValue=""><option value="">{t.choose}</option>{t.budgets.map(b=><option key={b} value={b}>{b}</option>)}</select></F>
</div>
{isEv&&<fieldset className="quote-ev"><legend>{t.eventDetails}</legend><div className="fgrid">
<F id="type" label={t.type} err={e.type}><select {...a('type',e)} defaultValue={catOk}><option value="">{t.choose}</option>{CATS.map(c=><option key={c.id} value={c.id}>{c[lang]}</option>)}</select></F>
<F id="date" label={t.date} err={e.date}><input {...a('date',e)} type="date"/></F>
<F id="loc" label={t.loc} err={e.loc}><input {...a('loc',e)} maxLength={200}/></F>
</div></fieldset>}
<F id="msg" label={t.msg} err={e.msg}><textarea {...a('msg',e)} rows={5} maxLength={2000}/></F>
{st==='fail'&&<p className="err" role="alert">{t.fail}</p>}<button className="block btn" disabled={st==='busy'}>{st==='busy'?t.busy:t.send}</button></form></>)}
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
