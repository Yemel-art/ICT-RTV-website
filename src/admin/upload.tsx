/* Envoi d'image commun à toute l'administration (déc. 2026) : XMLHttpRequest pour la vraie
   progression octet par octet, puis phase de nettoyage/conversion côté serveur. L'aperçu local
   (URL.createObjectURL) s'affiche immédiatement, sans attendre la conversion WebP. */
import {useEffect,useState} from 'react';

export type UploadProgress={phase:'upload'|'process';percent:number};
export type UploadedMedia={id:number;kind:string;path:string;thumb:string|null;credit:string;width?:number|null;height?:number|null;duplicate?:boolean;message?:string};

export function uploadMedia(file:File,credit='',onProgress?:(p:UploadProgress)=>void):Promise<UploadedMedia>{
 return new Promise((resolve,reject)=>{
  const fd=new FormData();fd.append('credit',credit);fd.append('file',file);
  const xhr=new XMLHttpRequest();
  xhr.open('POST','/api/admin/media');
  xhr.setRequestHeader('X-Requested-With','ict-admin');
  xhr.upload.onprogress=(e)=>{if(e.lengthComputable&&e.total>0)onProgress?.({phase:'upload',percent:Math.max(1,Math.min(100,Math.round(e.loaded/e.total*100)))})};
  xhr.upload.onload=()=>onProgress?.({phase:'process',percent:100});
  xhr.onload=()=>{
   let j:any={};try{j=JSON.parse(xhr.responseText)}catch{}
   if(xhr.status>=200&&xhr.status<300&&j&&typeof j==='object'&&j.id)resolve(j as UploadedMedia);
   else{
    const msg=j?.message||(xhr.status===415?'Format refusé (JPEG, PNG ou WebP).':xhr.status===413?'Fichier trop volumineux.':'Téléversement impossible.');
    reject(new Error(msg));
   }
  };
  xhr.onerror=()=>reject(new Error('Envoi impossible. Vérifiez votre connexion.'));
  xhr.onabort=()=>reject(new Error('Envoi annulé.'));
  xhr.send(fd);
 });
}

export function useObjectUrl(file:File|null|undefined):string|null{
 const [url,setUrl]=useState<string|null>(null);
 useEffect(()=>{if(!file){setUrl(null);return}const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u)},[file]);
 return url;
}

/* Petite barre de chargement : pourcentage réel pendant l'envoi, puis animation pendant le
   nettoyage/la conversion WebP côté serveur. */
export function UploadBar({progress,label,compact}:{progress:UploadProgress|null|undefined;label?:string;compact?:boolean}){
 if(!progress)return null;
 const uploading=progress.phase==='upload';
 const pct=Math.max(0,Math.min(100,Math.round(progress.percent)));
 const text=uploading?`Envoi ${pct} %`:'Nettoyage et conversion…';
 return(<div className={'upbar'+(compact?' compact':'')} role="status" aria-live="polite">
  {label&&<span className="upbar-name">{label}</span>}
  <div className="upbar-track" role="progressbar" aria-label={label||'Progression de l’envoi'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploading?pct:100} aria-valuetext={text}>
   <i className={uploading?'':'is-proc'} style={uploading?{width:pct+'%'}:undefined}/>
  </div>
  <span className="upbar-txt">{text}</span>
 </div>);
}
