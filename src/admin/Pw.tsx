import {useState} from 'react';
/* Password field with the usual eye button (show / hide while typing) and a Caps Lock warning. */
const Eye=({off}:{off:boolean})=><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>{off&&<path d="M3 3l18 18"/>}</svg>;
export function Pw({id,name,label,auto='current-password',value,onChange,hint,min}:{id:string;name?:string;label:string;auto?:string;value?:string;onChange?:(v:string)=>void;hint?:string;min?:number}){
const [show,setShow]=useState(false),[caps,setCaps]=useState(false);
const key=(e:React.KeyboardEvent<HTMLInputElement>)=>setCaps(e.getModifierState?.('CapsLock')??false);
return(<div className="f"><label htmlFor={id}>{label}</label>
<div className="pw"><input id={id} name={name||id} type={show?'text':'password'} autoComplete={auto} required minLength={min} value={value} onChange={onChange&&(e=>onChange(e.target.value))} onKeyUp={key} onKeyDown={key} onBlur={()=>setCaps(false)} spellCheck={false} autoCapitalize="off" aria-describedby={hint?id+'-h':undefined}/>
<button type="button" className="pw-eye" aria-pressed={show} aria-controls={id} aria-label={show?'Masquer le mot de passe':'Afficher le mot de passe'} title={show?'Masquer':'Afficher'} onClick={()=>setShow(!show)}><Eye off={show}/></button></div>
{hint&&<small id={id+'-h'} className="note">{hint}</small>}{caps&&<small className="err">Majuscules activées (Verr. Maj).</small>}</div>)}
/* A recovery key shown once: copy and download buttons, and a tick to confirm it was noted. */
export function KeyBox({k,email,onDone,done='Continuer'}:{k:string;email:string;onDone:()=>void;done?:string}){const [ok,setOk]=useState(false),[cp,setCp]=useState(false);
const dl=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([`ICT.RTV administration\nE-mail : ${email}\nClé de secours : ${k}\n\nÀ utiliser sur /admin > « Mot de passe oublié ? ». Valable une seule fois ; une nouvelle clé est donnée après usage.\n`],{type:'text/plain'}));a.download='ict-rtv-cle-de-secours.txt';a.click();URL.revokeObjectURL(a.href)};
return(<div className="keybox" role="region" aria-label="Clé de secours"><p className="label">Clé de secours · affichée une seule fois</p><p className="key">{k}</p>
<p className="note">Notez-la ou téléchargez-la et rangez-la en lieu sûr (pas sur l’ordinateur partagé). Elle permet de choisir un nouveau mot de passe si vous l’oubliez. Elle ne fonctionne qu’une fois : une nouvelle clé s’affiche après usage.</p>
<div className="acts"><button type="button" className="btn line" onClick={async()=>{try{await navigator.clipboard.writeText(k);setCp(true)}catch{setCp(false)}}}>{cp?'Copiée ✓':'Copier'}</button><button type="button" className="btn line" onClick={dl}>Télécharger (.txt)</button></div>
<label className="chk"><input type="checkbox" checked={ok} onChange={e=>setOk(e.target.checked)}/>J’ai noté ma clé de secours</label>
<button type="button" className="block btn" disabled={!ok} onClick={onDone}>{done}</button></div>)}
