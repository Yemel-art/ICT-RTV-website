/* Server renderer (Lot 2): built by Vite as dist/server/entry-server.js and called by server/index.ts for every
   public page. It renders the same React tree as the browser (page components imported eagerly, no lazy chunks)
   inside a StaticRouter, with the page's data injected in #ict-init, so the main content is in the HTML before JS. */
import {renderToString} from 'react-dom/server';import {StaticRouter} from 'react-router-dom/server';
import AppShell,{type AppComps} from './AppShell';import Home from './Home';import Page from './pages';import {Article,AuthorPage} from './News';import {EventDetail,ShowDetail} from './Content';import {ServiceDetail} from './Production';import {setServerBoot,type Boot} from './boot';
const C:AppComps={Home,Page,Article,Author:AuthorPage,EventDetail,ShowDetail,ServiceDetail,Admin:()=>null};
export function render(url:string,boot:Boot):string{
 setServerBoot(boot);
 try{return renderToString(<StaticRouter location={url}><AppShell C={C}/></StaticRouter>)}
 finally{setServerBoot(null)}
}
