/* Google AdSense — blocs manuels, uniquement sur les pages Actualités (liste + article).
   The AdSense loader is in index.html <head> (site-wide, required for Google's site check), but no ad unit is
   rendered anywhere else. An empty `slot` disables its placement completely (no DOM, no push).
   Units created in AdSense (Annonces > Par bloc d'annonces), display responsive. */
export const ADS_CLIENT='ca-pub-5960977716183080';
type Unit={slot:string;format?:string;layout?:string};
export const AD_SLOTS:{[k in 'newsList'|'newsArticle']:Unit}={
 /* « actualité - liste » : un bandeau entre « En images » et « Dernières publications ». */
 newsList:{slot:'8495313821',format:'auto'},
 /* « Actualité - article » : un bandeau après le corps de l'article, avant mots-clés et sources. */
 newsArticle:{slot:'9106998397',format:'auto'},
};
