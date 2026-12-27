/* Créatifs page content: defaults + admin overrides.
   Every visible text of src/Production.tsx has a stable flat key (e.g. "svc.audiovisual-production.title.en").
   The admin « Créatifs » tab saves only the texts that differ from the defaults under settings.production_content;
   the public page and the quote form read them from /api/production-content and fall back to the defaults in
   src/data/production.ts. Photos stay in « Photos et vidéos du site », event prices in « Tarifs ». */
import {useEffect,useMemo,useState} from 'react';import {bootHere} from '../boot';
import type {Lang} from '../i18n/routes';
import {P_SERVICES,P_WEB,P_EVENT_OPTIONS,P_PACKS,P_CUSTOM,P_CM_ONE,P_CM_LEVELS,P_WORK_CATS,P_WHY,PROD_UI} from './production';
import type {Bi} from './production';

export type ProdOverrides=Record<string,string>;
type UIDef=typeof PROD_UI.en;
export type LocalUI={[K in keyof UIDef]:UIDef[K] extends string?string:UIDef[K] extends unknown[]?string[]:never};

/** Every editable text with its two default versions (EN / FR). */
export function textDefaults():Record<string,Bi>{
 const o:Record<string,Bi>={};
 for(const k of Object.keys(PROD_UI.en)){
  const en=(PROD_UI.en as Record<string,unknown>)[k],fr=(PROD_UI.fr as Record<string,unknown>)[k];
  if(typeof en==='string')o[`ui.${k}`]={en,fr:String(fr??'')};
  else if(Array.isArray(en))en.forEach((v,i)=>{o[`ui.${k}.${i}`]={en:String(v),fr:String((fr as string[]|undefined)?.[i]??'')}});
 }
 for(const s of P_SERVICES){o[`svc.${s.id}.title`]=s.title;o[`svc.${s.id}.desc`]=s.desc;s.items.forEach((it,i)=>{o[`svc.${s.id}.items.${i}`]=it})}
 o['web.price']=P_WEB.price;o['web.note']=P_WEB.note;o['web.cta']=P_WEB.cta;
 for(const e of P_EVENT_OPTIONS){o[`ev.${e.id}.title`]=e.title;o[`ev.${e.id}.desc`]=e.desc}
 for(const p of P_PACKS){o[`pack.${p.id}.title`]=p.title;o[`pack.${p.id}.target`]=p.target;p.includes.forEach((it,i)=>{o[`pack.${p.id}.includes.${i}`]=it})}
 o['custom.eyebrow']=P_CUSTOM.eyebrow;o['custom.title']=P_CUSTOM.title;o['custom.desc']=P_CUSTOM.desc;o['custom.cta']=P_CUSTOM.cta;
 P_CM_ONE.forEach((it,i)=>{o[`cm.one.${i}`]=it});
 for(const lv of P_CM_LEVELS)o[`cm.level.${lv.id}`]=lv.name;
 for(const c of P_WORK_CATS)o[`workcat.${c.id}`]=c.name;
 P_WHY.forEach((w,i)=>{o[`why.${i}.title`]=w.title;o[`why.${i}.text`]=w.text});
 return o;
}

function tx(ov:ProdOverrides,key:string,def:Bi):Bi{
 const g=(l:Lang)=>{const v=ov[`${key}.${l}`];return v!==undefined&&v.trim()!==''?v:def[l]};
 return {en:g('en'),fr:g('fr')};
}

/** Default content with the saved overrides applied; texts stay bilingual ({en,fr}). */
export function buildProdContent(ov:ProdOverrides={}){
 return {
  services:P_SERVICES.map(s=>({...s,title:tx(ov,`svc.${s.id}.title`,s.title),desc:tx(ov,`svc.${s.id}.desc`,s.desc),items:s.items.map((it,i)=>tx(ov,`svc.${s.id}.items.${i}`,it))})),
  web:{price:tx(ov,'web.price',P_WEB.price),note:tx(ov,'web.note',P_WEB.note),cta:tx(ov,'web.cta',P_WEB.cta)},
  eventOptions:P_EVENT_OPTIONS.map(e=>({...e,title:tx(ov,`ev.${e.id}.title`,e.title),desc:tx(ov,`ev.${e.id}.desc`,e.desc)})),
  packs:P_PACKS.map(p=>({...p,title:tx(ov,`pack.${p.id}.title`,p.title),target:tx(ov,`pack.${p.id}.target`,p.target),includes:p.includes.map((it,i)=>tx(ov,`pack.${p.id}.includes.${i}`,it))})),
  custom:{...P_CUSTOM,eyebrow:tx(ov,'custom.eyebrow',P_CUSTOM.eyebrow),title:tx(ov,'custom.title',P_CUSTOM.title),desc:tx(ov,'custom.desc',P_CUSTOM.desc),cta:tx(ov,'custom.cta',P_CUSTOM.cta)},
  cmOne:P_CM_ONE.map((it,i)=>tx(ov,`cm.one.${i}`,it)),
  cmLevels:P_CM_LEVELS.map(lv=>({...lv,name:tx(ov,`cm.level.${lv.id}`,lv.name)})),
  workCats:P_WORK_CATS.map(c=>({...c,name:tx(ov,`workcat.${c.id}`,c.name)})),
  why:P_WHY.map((w,i)=>({title:tx(ov,`why.${i}.title`,w.title),text:tx(ov,`why.${i}.text`,w.text)})),
 };
}
export type ProdContent=ReturnType<typeof buildProdContent>;

/** Interface strings and section copy for one language. */
export function uiFor(lang:Lang,ov:ProdOverrides={}):LocalUI{
 const out:Record<string,string|string[]>={};
 for(const k of Object.keys(PROD_UI.en)){
  const en=(PROD_UI.en as Record<string,unknown>)[k],fr=(PROD_UI.fr as Record<string,unknown>)[k];
  if(typeof en==='string')out[k]=tx(ov,`ui.${k}`,{en,fr:String(fr??'')})[lang];
  else if(Array.isArray(en))out[k]=en.map((v,i)=>tx(ov,`ui.${k}.${i}`,{en:String(v),fr:String((fr as string[]|undefined)?.[i]??'')})[lang]);
 }
 return out as LocalUI;
}

export function prodOverridesFrom(db:any):ProdOverrides{
 try{const r=db.prepare("SELECT value FROM settings WHERE key='production_content'").get() as {value?:string}|undefined;const o=r?.value?JSON.parse(r.value):{};return o&&typeof o==='object'&&!Array.isArray(o)?o as ProdOverrides:{}}catch{return {}}
}

let cache:Promise<ProdOverrides>|null=null;
export function useProdOverrides(){
 const [ov,setOv]=useState<ProdOverrides>(()=>bootHere()?.prod||{});
 useEffect(()=>{if(bootHere()?.prod)return;let live=true;
  (cache??=fetch('/api/production-content').then(r=>r.ok?r.json():{}).catch(()=>({}))).then((j:unknown)=>{
   if(live&&j&&typeof j==='object'&&!Array.isArray(j))setOv(j as ProdOverrides)});
  return()=>{live=false}},[]);
 return ov;
}
export function useProdContent(lang:Lang){
 const ov=useProdOverrides();
 return useMemo(()=>({...buildProdContent(ov),ui:uiFor(lang,ov)}),[lang,ov]);
}
