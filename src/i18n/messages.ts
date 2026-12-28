import type {Lang,PageKey} from './routes';
/* Draft translations: to be reviewed by the owner. */
export const NAV:Record<Lang,Record<PageKey,string>>={
en:{home:'Home',about:'About',radio:'Programmes',tv:'Shows',news:'News',events:'Events',podcasts:'Podcasts',music:'Music',team:'Our Team',services:'Media Services',production:'Creatives',media:'Media',contact:'Contact',quote:'Quote request',policy:'Editorial policy'},
fr:{home:'Accueil',about:'À propos',radio:'Programmes',tv:'Émissions',news:'Actualités',events:'Événements',podcasts:'Podcasts',music:'Musique',team:'Notre équipe',services:'Services médias',production:'Créatifs',media:'Média',contact:'Contact',quote:'Demander un devis',policy:'Politique éditoriale'}};
/* Titles shown in <title> (unique per language) when the NAV label alone would be identical in FR and EN. */
export const PAGE_TITLES:Record<Lang,Partial<Record<PageKey,string>>>={
 en:{podcasts:'Podcasts and video',radio:'Radio programmes',contact:'Contact us'},
 fr:{podcasts:'Podcasts et vidéos',radio:'Programmes radio',contact:'Nous contacter'}};
export const pageTitle=(lang:Lang,k:PageKey)=>PAGE_TITLES[lang][k]||NAV[lang][k];
export const UI={en:{skip:'Skip to content',lang:'Français'},fr:{skip:'Aller au contenu',lang:'English'}};
export const SLOGAN={fr:'Un Média, Plusieurs Possibilités.',en:"Let's make it known"};/* exact brand wording */
