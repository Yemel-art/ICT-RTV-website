// After `vite build`: preload the four Latin WOFF2 files that every public page renders with (Archivo 500/800,
// Chivo Mono 500, Archivo Expanded 900). They are hashed by Vite, so the links are added to dist/index.html here;
// the server keeps them when it inlines the stylesheet. Other unicode-range subsets stay on-demand.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const WANT=[/^archivo-latin-500-normal-.*\.woff2$/,/^archivo-latin-800-normal-.*\.woff2$/,/^chivo-mono-latin-500-normal-.*\.woff2$/,/^archivo-expanded-900-latin-(?!ext-).*\.woff2$/];
const files=readdirSync('dist/assets').filter(f=>WANT.some(re=>re.test(f)));
const links=files.map(f=>`<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${f}">`).join('');
const p='dist/index.html';let html=readFileSync(p,'utf8');
if(!html.includes('rel="preload" as="font"'))html=html.replace('</title>',()=>'</title>'+links);
writeFileSync(p,html);
console.log(`preload-fonts: ${files.length} latin fonts`);
