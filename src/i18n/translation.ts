/* Translation completeness (decision § 13, question 7): FR is required, EN is optional. The EN detail page exists only
   when the English version is complete (title/name + body/description present in EN); same rule as server/seo.ts. */
export const trText=(v:any,lang:'fr'|'en'):string=>typeof v==='string'?v:(v?.[lang]||v?.[lang==='en'?'fr':'en']||'');
export function completeIn(data:any,fields:string[],lang:'fr'|'en'):boolean{
 if(!data)return false;
 return fields.every(f=>{const v=data[f];const s=typeof v==='string'?v:String(v?.[lang]??'');return s.trim().length>0});
}
