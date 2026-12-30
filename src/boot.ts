/* Initial page data (Lot 2): the server renders the public pages and embeds the exact data they need
   (slots, settings, partners, hero videos, prices, Créatifs texts, items, chapters) in a non-executable
   JSON data block (#ict-init). On the first render the hooks read it synchronously, so the browser HTML
   and the hydrated React tree are identical and no /api round-trip is needed for the first screen. */
import type {Slot} from './slots';import type {Lang} from './i18n/routes';
export type BootAuthor={slug:string;name:string;role?:{fr:string;en:string};bio?:{fr:string;en:string};media?:{id?:number;path:string;thumb?:string|null;credit?:string;srcset?:string}|null};
export type BootItem={id:number;slug:string;published?:boolean;date:string|null;updated_at?:string|null;media:{id?:number;path:string;thumb?:string|null;credit?:string;srcset?:string}|null;data:Record<string,any>;author?:BootAuthor;reading?:{fr:number;en:number};views?:number;enReady?:boolean};
export type BootPartner={name:string;path:string|null;thumb?:string|null};
export type Boot={
 path?:string;
 now?:number;/* server render time (ms) and its year in Douala: keeps cached HTML and hydration in step for date-based lists */
 year?:number;
 slots?:Record<string,Slot>;
 settings?:Record<string,string>;
 partners?:BootPartner[];
 hero?:{media:string|null;production:string|null};
 prices?:Record<string,number[]>;
 prod?:Record<string,string>;
 items?:Record<string,BootItem[]>;
 item?:BootItem|null;
 chapters?:{shows:BootItem[];radio:BootItem[];news:BootItem[];events:BootItem[];podcasts:BootItem[];team:BootItem[];stats:BootItem[];slots:Record<string,Slot>};
 authorPage?:{author:BootAuthor;items:BootItem[]};
 policyPage?:{lang:Lang;text:string};
 flags?:{policy:{fr:boolean;en:boolean}};
 ga?:string;/* GA4 measurement ID from the server environment (only loaded after consent) */
 notFound?:boolean;
};
let serverBoot:Boot|null=null,clientBoot:Boot|null|undefined;
export function setServerBoot(b:Boot|null){serverBoot=b}
export function getBoot():Boot|null{
 if(typeof document==='undefined')return serverBoot;
 if(clientBoot===undefined){try{const el=document.getElementById('ict-init');const j=el?JSON.parse(el.textContent||'{}'):null;
  clientBoot=j&&typeof j==='object'&&!Array.isArray(j)?j as Boot:null;
  /* Public contact e-mail is kept out of #ict-init: home/contact carry it in a meta tag (server and client agree). */
  const meta=document.querySelector('meta[name="ict-contact-email"]')?.getAttribute('content');
  if(clientBoot&&meta)clientBoot.settings={...(clientBoot.settings||{}),email:meta}}catch{clientBoot=null}}
 return clientBoot}
/** The boot data for the page being rendered (same pathname), else null (e.g. after a client-side navigation). */
export function bootHere():Boot|null{const b=getBoot();if(!b)return null;const p=typeof location!=='undefined'?location.pathname:b.path;return b.path&&b.path===p?b:null}
