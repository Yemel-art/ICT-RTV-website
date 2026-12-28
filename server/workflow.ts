/* ICT.RTV — validation avant soumission et avant publication (lot 4).
   FR obligatoire, EN facultatif (décision du § 13, question 7 : la version anglaise est publiée à part entière
   seulement quand elle est complète ; la traduction reste manuelle). Les contenus déjà publiés avant la refonte ne
   sont pas revalidés rétroactivement : cette fonction n'est appelée que sur Soumettre / Publier. */
import {cleanSources,getAuthor,newsImageIssue} from './editorial';

export type Missing={code:string;label:string};
export type ValidateInput={type:string;data:any;mediaId:number|null;date?:string|null};
const str=(v:any):string=>typeof v==='string'?v.trim():v&&typeof v==='object'&&!Array.isArray(v)?String(v.fr??'').trim():'';
const txt=(v:any,lang:'fr'|'en'='fr'):string=>typeof v==='string'?v.trim():String(v?.[lang]??'').trim();

export function validateItemForPublish({type,data,mediaId}:ValidateInput):Missing[]{
 const d=data&&typeof data==='object'?data:{},out:Missing[]=[];
 const need=(code:string,label:string,ok:boolean)=>{if(!ok)out.push({code,label})};
 if(type==='news'){
  need('title_fr','Titre (FR)',!!txt(d.title,'fr'));
  need('excerpt_fr','Extrait (FR)',!!txt(d.excerpt,'fr'));
  need('body_fr','Texte complet (FR)',!!txt(d.body,'fr'));
  need('category_fr','Rubrique (FR)',!!txt(d.category,'fr'));
  need('author','Auteur',!!getAuthor(typeof d.author==='string'?d.author:undefined));
  const cs=cleanSources(d.sources);
  need('sources','Au moins une source valide',cs.ok&&cs.sources.length>0);
  const issue=newsImageIssue(mediaId);
  if(issue==='image_size')out.push({code:'image_size',label:'Image de couverture trop petite (1200 × 675 px minimum)'});
  else if(issue==='image_ratio')out.push({code:'image_ratio',label:'Image de couverture non conforme (16:9 obligatoire)'});
  else if(issue)out.push({code:'image',label:'Image de couverture (JPEG, PNG ou WebP)'});
 }else if(type==='events'){
  need('title_fr','Titre (FR)',!!txt(d.title,'fr'));
  need('description_fr','Description (FR)',!!txt(d.description,'fr'));
 }else if(type==='podcasts'){
  need('title_fr','Titre (FR)',!!txt(d.title,'fr'));
  need('description_fr','Description (FR)',!!txt(d.description,'fr'));
 }else if(type==='shows'){
  need('name','Nom de l’émission',!!str(d.name));
  need('description_fr','Description (FR)',!!txt(d.description,'fr'));
 }else if(type==='team'){
  need('name','Nom complet',!!str(d.name));
 }else if(type==='stats'){
  need('label_fr','Libellé (FR)',!!txt(d.label,'fr'));
  need('value','Valeur (nombre)',!!str(d.value));
  need('source','Source du chiffre',!!str(d.source));
 }else if(type==='radio'){
  need('title_fr','Titre du programme (FR)',!!txt(d.title,'fr'));
  need('description_fr','Description (FR)',!!txt(d.description,'fr'));
 }
 return out;
}

/* Révision de la version anglaise : complète seulement si tous les champs de la langue sont remplis. */
export const hasEnglish=(data:any,fields:string[])=>!!data&&fields.every(f=>!!txt(data[f],'en'));
