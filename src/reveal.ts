import {useEffect} from 'react';import gsap from 'gsap';import {bindScrollTriggers} from './scroll';
/* Reveals every [data-reveal] element once as it scrolls into view. Shorter distance on phones; nothing under reduced motion.
   ScrollTrigger is loaded on demand: pages that never use reveals (the home page in particular) do not
   download or initialise ScrollTrigger at all. */
export function useReveal(dep?:unknown){useEffect(()=>{if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
let dead=false,ctx:{revert:()=>void}|null=null;
import('gsap/ScrollTrigger').then(({ScrollTrigger})=>{if(dead)return;
 gsap.registerPlugin(ScrollTrigger);bindScrollTriggers(ScrollTrigger.update);
 const d=innerWidth<700?16:44;
 ctx=gsap.context(()=>{gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach(el=>gsap.from(el,{y:d,opacity:0,duration:.55,ease:'expo.out',scrollTrigger:{trigger:el,start:'top 92%',once:true}}))})});
return()=>{dead=true;ctx?.revert()}},[dep])}
