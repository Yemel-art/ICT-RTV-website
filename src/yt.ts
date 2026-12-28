/* YouTube helpers (Dec 2026): the site only embeds YouTube through youtube-nocookie.com, and a player is only
   loaded after a click (no iframe is created before the visitor asks for the video). Admins paste any usual YouTube
   link (watch, youtu.be, Shorts, live, embed) or the 11-character video id; it is validated on the server too. */
const YT_RE=/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
/** The 11-character video ID from a YouTube link (or an ID typed as-is), or null when it is not one. */
export function ytId(u:string):string|null{const s=(u||'').trim();if(!s)return null;const m=s.match(YT_RE);if(m)return m[1];return /^[A-Za-z0-9_-]{11}$/.test(s)?s:null}
/** Click-to-play embed URL on youtube-nocookie.com: starts on click, normal controls, no related videos, inline on phones. */
export function ytPlayerSrc(id:string,opts:{api?:boolean}={}):string{
 const p=`autoplay=1&playsinline=1&rel=0&modestbranding=1${opts.api?'&enablejsapi=1':''}`;
 return `https://www.youtube-nocookie.com/embed/${id}?${p}`;
}
