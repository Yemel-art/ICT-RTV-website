import type {Lang} from '../i18n/routes';
/* Dates are formatted in Cameroon time (Africa/Douala) on the server and in the browser alike, so the
   server-rendered HTML and the hydrated page always show the same day and time. */
export const LOC=(l:Lang)=>l==='fr'?'fr-FR':'en-GB';
const TZ='Africa/Douala';
export function fmtDate(d:string|null|undefined,l:Lang,withTime=false):string{
 if(!d)return '';const x=new Date(d);if(isNaN(x.getTime()))return '';
 const o:Intl.DateTimeFormatOptions={dateStyle:'long',timeZone:TZ,...(withTime&&d.includes('T')?{timeStyle:'short'}:{})};
 return x.toLocaleString(LOC(l),o);
}
export function dateParts(d:string|null|undefined,l:Lang):{day:string;mon:string;yr:number}|null{
 if(!d)return null;const x=new Date(d);if(isNaN(x.getTime()))return null;
 return {day:x.toLocaleDateString(LOC(l),{day:'2-digit',timeZone:TZ}),mon:x.toLocaleDateString(LOC(l),{month:'short',timeZone:TZ}).replace('.','').toUpperCase(),yr:Number(x.toLocaleDateString(LOC(l),{year:'numeric',timeZone:TZ}))};
}
