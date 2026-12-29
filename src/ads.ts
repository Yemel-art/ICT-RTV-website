/* Google AdSense — blocs manuels, uniquement sur les pages Actualités (liste + article).
   The AdSense loader is in index.html <head> (site-wide, required for Google's site check), but no ad unit is
   rendered anywhere else. An empty `slot` disables its placement completely (no DOM, no push).
   Create each unit in AdSense (Annonces > Par bloc d'annonces), then paste its data-ad-slot ID below. */
export const ADS_CLIENT='ca-pub-5960977716183080';
type Unit={slot:string;format?:string;layout?:string};
export const AD_SLOTS:{[k in 'newsList'|'newsArticle']:Unit}={
 /* News list: one banner between "En images" and "Latest stories". */
 newsList:{slot:'',format:'auto'},
 /* Article: one banner after the article body, before tags and sources. */
 newsArticle:{slot:'',format:'auto'},
};


