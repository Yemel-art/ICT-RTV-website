import {useNavigate} from 'react-router-dom';import {go} from '../transition';
/* morph: the link's card ([data-card] or <article>) has a [data-morph] thumbnail that grows into the next page's [data-hero] image */
/* ariaHidden: a second, mouse-only route to a page already linked nearby (e.g. a photo next to its title link) */
export default function L({to,children,className,morph,ariaHidden}:{to:string;children:React.ReactNode;className?:string;morph?:boolean;ariaHidden?:boolean}){const n=useNavigate();
return <a href={to} className={className} {...(ariaHidden?{'aria-hidden':true,tabIndex:-1}:{})} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();
go(n,to,morph?e.currentTarget.closest('[data-card],article')?.querySelector<HTMLElement>('[data-morph]'):null)}}>{children}</a>}
