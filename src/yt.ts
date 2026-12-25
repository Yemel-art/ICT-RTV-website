/* YouTube helpers (Dec 2026): the home screen's Media / Production halves can play a YouTube video as their
   background instead of a second photo. Admins paste any usual YouTube link (watch, youtu.be, Shorts, live, embed)
   or the 11-character video ID; the site stores the link and embeds the video automatically, muted and looping. */
const YT_RE=/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
/** The 11-character video ID from a YouTube link (or an ID typed as-is), or null when it is not one. */
export function ytId(u:string):string|null{const s=(u||'').trim();if(!s)return null;const m=s.match(YT_RE);if(m)return m[1];return /^[A-Za-z0-9_-]{11}$/.test(s)?s:null}
/** Embed URL: autoplay, muted (browsers only allow autoplay without sound), looped, no controls, no related videos. */
export const ytEmbed=(id:string,autoplay=true)=>`https://www.youtube-nocookie.com/embed/${id}?autoplay=${autoplay?1:0}&mute=1&loop=1&playlist=${id}&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&disablekb=1&fs=0`;
