/* Corps d'article partagé entre le site public (SSR + hydratation) et l'aperçu de l'éditeur (lot 5).
   Les anciens articles (format texte) sont rendus en paragraphes comme avant ; les nouveaux (HTML) passent par
   l'assainisseur partagé à chaque rendu (double barrière serveur + SSR). */
import {articleBodyHtml} from '../lib/sanitize';
export default function ArticleBody({data,lang,className='article-body'}:{data:any;lang:'fr'|'en';className?:string}){
 return <div className={className} dangerouslySetInnerHTML={{__html:articleBodyHtml(data,lang)}}/>;
}
