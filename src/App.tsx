import type {ComponentType} from 'react';
import AppShell,{type AppComps} from './AppShell';import Home from './Home';import {resolve} from './i18n/routes';
/* The home page is in the entry bundle; every other page (and the admin) is loaded only when it is opened:
   visitors of the public home do not download the production/forms/pages code. The landing page's chunk is
   preloaded before hydration (preloadRoute), so the hydrated tree renders synchronously from the server HTML. */
function lazyMod<M,T extends ComponentType<any>>(load:()=>Promise<M>,pick:(m:M)=>T){
 let mod:M|null=null,p:Promise<void>|null=null;
 const start=()=>p??=load().then(m=>{mod=m});
 const C=(props:any)=>{if(!mod)throw start();const Comp=pick(mod);return <Comp {...props}/>};
 return {C,preload:()=>start()};
}
const P=lazyMod(()=>import('./pages'),m=>m.default);
const A=lazyMod(()=>import('./News'),m=>m.Article);
const AU=lazyMod(()=>import('./News'),m=>m.AuthorPage);
const EV=lazyMod(()=>import('./Content'),m=>m.EventDetail);
const SH=lazyMod(()=>import('./Content'),m=>m.ShowDetail);
const SV=lazyMod(()=>import('./Production'),m=>m.ServiceDetail);
const AD=lazyMod(()=>import('./admin/Admin'),m=>m.default);
const COMPS:AppComps={Home,Page:P.C,Article:A.C,Author:AU.C,EventDetail:EV.C,ShowDetail:SH.C,ServiceDetail:SV.C,Admin:AD.C};
/** Load the chunk of the page at `pathname` before hydrating it (no-op for the home page, unknown paths). */
export async function preloadRoute(pathname:string){try{
 if(pathname.startsWith('/admin')){await AD.preload();return}
 if(/^\/(fr|en)\/(auteurs|authors)\//.test(pathname)){await AU.preload();return}
 const r=resolve(pathname);if(!r||r.key==='home')return;
 if(r.key==='news'&&r.rest){await A.preload();return}
 if(r.key==='events'&&r.rest){await EV.preload();return}
 if(r.key==='tv'&&r.rest){await SH.preload();return}
 if(r.key==='production'&&r.rest){await SV.preload();return}
 await P.preload();
}catch{/* the client render will try again */}}
export default function App(){return <AppShell C={COMPS}/>}
