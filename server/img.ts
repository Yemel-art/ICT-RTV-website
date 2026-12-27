/* Read the pixel dimensions of an uploaded image (WebP, JPEG, PNG) from its header.
   Used by the public slot API and the HTML head (preload / width-height attributes). */
import {closeSync,openSync,readSync,statSync} from 'node:fs';

export type Dim={w:number;h:number};
const cache=new Map<string,{mtime:number;size:number;dim:Dim|null}>();

function parse(buf:Buffer):Dim|null{
 if(buf.length<30)return null;
 if(buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'){
  const fmt=buf.toString('ascii',12,16);
  if(fmt==='VP8X')return {w:1+buf.readUIntLE(24,3),h:1+buf.readUIntLE(27,3)};
  if(fmt==='VP8L'){if(buf[20]!==0x2f)return null;const v=buf.readUInt32LE(21);return {w:(v&0x3fff)+1,h:((v>>>14)&0x3fff)+1};}
  if(fmt==='VP8 '){if(buf[23]!==0x9d||buf[24]!==0x01||buf[25]!==0x2a)return null;return {w:buf.readUInt16LE(26)&0x3fff,h:buf.readUInt16LE(28)&0x3fff};}
  return null;
 }
 if(buf[0]===0x89&&buf[1]===0x50&&buf[2]===0x4e&&buf[3]===0x47)return {w:buf.readUInt32BE(16),h:buf.readUInt32BE(20)};
 if(buf[0]===0xff&&buf[1]===0xd8){
  let i=2;
  while(i+9<buf.length){
   if(buf[i]!==0xff){i++;continue}
   const m=buf[i+1];if(m===0xff){i++;continue}
   if(m===0xd8||m===0x01||(m>=0xd0&&m<=0xd7)){i+=2;continue}
   const len=buf.readUInt16BE(i+2);
   if((m>=0xc0&&m<=0xc3)||(m>=0xc5&&m<=0xc7)||(m>=0xc9&&m<=0xcb)||(m>=0xcd&&m<=0xcf))return {w:buf.readUInt16BE(i+7),h:buf.readUInt16BE(i+5)};
   if(len<2)return null;i+=2+len;
  }
 }
 return null;
}

export function fileDim(file:string):Dim|null{
 try{
  const st=statSync(file);const c=cache.get(file);
  if(c&&c.mtime===st.mtimeMs&&c.size===st.size)return c.dim;
  const fd=openSync(file,'r');const buf=Buffer.alloc(Math.min(st.size,65536));
  try{readSync(fd,buf,0,buf.length,0)}finally{closeSync(fd)}
  const dim=parse(buf);cache.set(file,{mtime:st.mtimeMs,size:st.size,dim});return dim;
 }catch{return null}
}
