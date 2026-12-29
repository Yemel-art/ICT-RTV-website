/* Team member public names: the nickname (surnom) is shown large, the full name small underneath.
   Existing members without a nickname keep their full name large only (no duplicate line). */
export function teamNames(data:any):{main:string;full:string}{
 const full=String(data?.name||'').trim(),nick=String(data?.nickname||'').trim();
 if(nick&&nick.toLowerCase()!==full.toLowerCase())return {main:nick,full};
 return {main:nick||full,full:''};
}
