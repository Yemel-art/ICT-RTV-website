import {scryptSync,randomBytes,timingSafeEqual} from 'node:crypto';
export const hash=(p:string)=>{const s=randomBytes(16);return s.toString('hex')+':'+scryptSync(p,s,64).toString('hex')};
export const verify=(p:string,h:string)=>{try{const [s,k]=String(h||'').split(':');if(!s||!k)return false;const a=scryptSync(p,Buffer.from(s,'hex'),64),b=Buffer.from(k,'hex');return a.length===b.length&&timingSafeEqual(a,b)}catch{return false}};
/* Recovery key: 20 characters in 4 groups (about 100 bits), no look-alike characters (0/O, 1/I/L). Stored hashed, shown once. */
const AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newKey=()=>{const b=randomBytes(20);return Array.from(b,x=>AB[x%AB.length]).join('').match(/.{5}/g)!.join('-')};
export const normKey=(k:string)=>k.toUpperCase().replace(/[^A-Z0-9]/g,'');
