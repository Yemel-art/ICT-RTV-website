// After `vite build`: write .br and .gz copies of text files in dist/, so the server can send
// compressed files (about 3x smaller) without compressing on every request.
import {readdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
const TEXT=/\.(js|css|html|svg|json|txt|xml|webmanifest)$/;
let n=0,before=0,after=0;
const walk=d=>{for(const f of readdirSync(d)){const p=join(d,f);
 if(p===join('dist','server'))continue;/* server bundle: loaded from disk by Node, never sent over HTTP */
 if(statSync(p).isDirectory()){walk(p);continue}
 if(!TEXT.test(f)||statSync(p).size<1024)continue;
 const buf=readFileSync(p),br=brotliCompressSync(buf,{params:{[constants.BROTLI_PARAM_QUALITY]:11}});
 writeFileSync(p+'.br',br);writeFileSync(p+'.gz',gzipSync(buf,{level:9}));n++;before+=buf.length;after+=br.length}};
walk('dist');
console.log(`precompress: ${n} files, ${(before/1024).toFixed(0)} KB -> ${(after/1024).toFixed(0)} KB (brotli)`);
