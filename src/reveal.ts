import {useEffect} from 'react';import gsap from 'gsap';import {ScrollTrigger} from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
/* Reveals every [data-reveal] element once as it scrolls into view. Shorter distance on phones; nothing under reduced motion. */
export function useReveal(dep?:unknown){useEffect(()=>{if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const d=innerWidth<700?24:64;
const ctx=gsap.context(()=>{gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach(el=>gsap.from(el,{y:d,opacity:0,duration:.8,ease:'expo.out',scrollTrigger:{trigger:el,start:'top 92%',once:true}}))});
return()=>ctx.revert()},[dep])}
