/* Pointer helpers. The custom violet-dot cursor and its trail were removed (Dec 2026): the browser's normal
   cursor is used everywhere. What remains is the mouse shortcut on cards: clicking a card's photo follows the
   card's own link (the title link stays the keyboard route). Not bound on /admin, touch screens or reduced motion. */
let on=false,off:(()=>void)|null=null;

/** Clicking a card's photo follows the card's own link (mouse only; the title link stays the keyboard route). */
function cardClicks(e:MouseEvent){const t=e.target as Element;if(e.button!==0||t.closest('a,button'))return;
const m=t.closest('[data-morph]');if(!m)return;const a=m.closest('[data-card],article')?.querySelector<HTMLAnchorElement>('a[href]');if(a)a.click()}

export function startCursor(){
if(on||location.pathname.startsWith('/admin'))return;
on=true;document.addEventListener('click',cardClicks);
off=()=>document.removeEventListener('click',cardClicks)}

export function stopCursor(){/* admin: unbind the card shortcut */
if(!on)return;on=false;off?.();off=null}
