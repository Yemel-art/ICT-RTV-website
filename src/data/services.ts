import type {Lang} from '../i18n/routes';
/* Official prices (FCFA, starting prices). Order matches PKGS. To be moved to the database + admin in Phase 5. */
export const CATS=[
{id:'weddings',p:[80,110,150,200,60],en:'Marriage ceremonies',fr:'Mariages'},
{id:'birthdays',p:[60,90,120,150,50],en:'Birthdays',fr:'Anniversaires'},
{id:'meetings',p:[50,70,100,150,50],en:'Meetings',fr:'Réunions'},
{id:'conferences',p:[80,70,120,150,50],en:'Conferences',fr:'Conférences'},
{id:'concerts',p:[100,120,150,250,80],en:'Concerts',fr:'Concerts'}];
export const PKGS={en:['Pictures only','Videos only','Pictures & videos','Pictures, videos & live streaming','Smartphone photography & videography'],
fr:['Photos seules','Vidéos seules','Photos & vidéos','Photos, vidéos & diffusion en direct','Photo & vidéo au smartphone']};
export const EXTRA={en:['Photo album design and printing','Picture enlargement and printing'],fr:['Conception et impression d’albums photo','Agrandissement et impression de photos']};
export const fcfa=(n:number,l:Lang)=>`${new Intl.NumberFormat(l==='fr'?'fr-FR':'en-US').format(n*1000)} FCFA`;

/* Admin-edited prices (full FCFA) override these defaults. */
export const fcfaFull=(n:number,l:Lang)=>`${new Intl.NumberFormat(l==='fr'?'fr-FR':'en-US').format(n)} FCFA`;
export const DEFAULTS:Record<string,number[]>=Object.fromEntries(CATS.map(c=>[c.id,c.p.map(n=>n*1000)]));
