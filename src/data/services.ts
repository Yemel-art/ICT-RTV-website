import type {Lang} from '../i18n/routes';
/* Official prices (FCFA, starting prices). Order matches PKGS. To be moved to the database + admin in Phase 5. */
export const CATS=[
{id:'weddings',p:[80,110,150,200,60],en:'Marriage ceremonies',fr:'Mariages'},
{id:'birthdays',p:[60,90,120,150,50],en:'Birthdays',fr:'Anniversaires'},
{id:'meetings',p:[50,70,100,150,50],en:'Meetings',fr:'Réunions'},
{id:'conferences',p:[80,70,120,150,50],en:'Conferences',fr:'Conférences'},
{id:'concerts',p:[100,120,150,250,80],en:'Concerts',fr:'Concerts'}];
/* Option labels from the Production brief (exact wording), in the same order as the price rows above. */
export const PKGS={en:['PICTURES ONLY','VIDEOS ONLY','PICTURES & VIDEOS','PICTURES, VIDEOS & LIVE STREAMING','MOBILE EVENT COVERAGE'],
fr:['PHOTOS SEULES','VIDÉOS SEULES','PHOTOS & VIDÉOS','PHOTOS, VIDÉOS & DIFFUSION EN DIRECT','COUVERTURE MOBILE DE L’ÉVÉNEMENT']};
export const EXTRA={en:['PHOTO ALBUM DESIGN & PRINTING','PICTURE ENLARGEMENT AND PRINTING'],fr:['CONCEPTION ET IMPRESSION D’ALBUMS PHOTO','AGRANDISSEMENT ET IMPRESSION DE PHOTOS']};
export const fcfa=(n:number,l:Lang)=>`${new Intl.NumberFormat(l==='fr'?'fr-FR':'en-US').format(n*1000)} FCFA`;

/* Admin-edited prices (full FCFA) override these defaults. */
export const fcfaFull=(n:number,l:Lang)=>`${new Intl.NumberFormat(l==='fr'?'fr-FR':'en-US').format(n)} FCFA`;
export const DEFAULTS:Record<string,number[]>=Object.fromEntries(CATS.map(c=>[c.id,c.p.map(n=>n*1000)]));
