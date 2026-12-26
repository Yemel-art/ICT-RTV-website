import {createInterface} from 'node:readline';import {db} from './db';import {hash,newKey,normKey} from './auth';
/* Usage: npm run admin:create   (asks for email and password)   or   npm run admin:create -- you@mail.com "password" */
let [email,pw]=process.argv.slice(2);
if(!email||!pw){const it=createInterface({input:process.stdin})[Symbol.asyncIterator]();
 const ask=async(q:string)=>{process.stdout.write(q);const r=await it.next();return String(r.value??'').trim()};
 email=email||await ask('Admin email: ');pw=pw||await ask('Admin password (at least 10 characters): ')}
if(!email||!pw||pw.length<10||pw.length>200){console.error('An email is required and the password needs 10 to 200 characters.');process.exit(1)}
/* Also the last resort for a forgotten password: run it again on the computer that runs the site, with the same e-mail. */
const key=newKey();
db.prepare('INSERT INTO admin_users(email,password_hash,recovery_hash) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash,recovery_hash=excluded.recovery_hash').run(email.toLowerCase(),hash(pw),hash(normKey(key)));
db.prepare('DELETE FROM sessions WHERE user_id=(SELECT id FROM admin_users WHERE email=?)').run(email.toLowerCase());
console.log('Admin ready:',email.toLowerCase());
console.log('\nRecovery key (clé de secours), write it down and keep it safe:\n\n   '+key+'\n\nIf you forget your password, use it on /admin > "Mot de passe oublié ?". It works once; a new one is shown after use.\n');process.exit(0);
