/* Rédaction (lot 1): one entry with type tabs, full-text search, filters (status, category, author, date), sort and
   pagination. The list itself and the existing forms/actions stay in Items.tsx; filters are applied by the server
   (GET /api/admin/items/:type?…) with the role rules of lot 4. */
import {useEffect,useMemo,useState} from 'react';import {CFG,Items} from './Items';
type Role='admin'|'intern';
type Target={type:string;q:string;stamp:number}|null;
const STATUS:[string,string][]=[['','Tous les statuts'],['draft','Brouillon'],['pending','À valider'],['changes','À corriger'],['published','Publié']];
const SORTS:[string,string][]=[['date_desc','Date (récente d’abord)'],['updated_desc','Dernière modification'],['title_asc','Titre (A → Z)']];
const PAGESIZE=[10,20,50];
export default function Redaction({role='admin',uid=null,target}:{role?:Role;uid?:number|null;target?:Target}){
 const types=Object.keys(CFG);
 const [type,setType]=useState(target?.type&&CFG[target.type]?target.type:'news');
 const [q,setQ]=useState(target?.q||''),[dq,setDq]=useState(target?.q||'');
 const [status,setStatus]=useState(''),[category,setCategory]=useState(''),[author,setAuthor]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[sort,setSort]=useState('date_desc'),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(10);
 const [authors,setAuthors]=useState<{slug:string;name:string}[]>([]);
 useEffect(()=>{if(target){if(CFG[target.type])setType(target.type);setQ(target.q||'');setDq(target.q||'');setPage(1)}},[target?.stamp]);
 useEffect(()=>{const t=setTimeout(()=>{setDq(q.trim());setPage(1)},250);return()=>clearTimeout(t)},[q]);
 useEffect(()=>{fetch('/api/admin/items/team',{headers:{'X-Requested-With':'ict-admin'}}).then(r=>r.ok?r.json():[]).then((l:any[])=>setAuthors(l.map(x=>({slug:x.slug,name:String(x.data?.name||x.slug)})))).catch(()=>{})},[]);
 const query=useMemo(()=>{const p=new URLSearchParams();if(dq)p.set('q',dq);if(status)p.set('status',status);if(category.trim())p.set('category',category.trim());if(author)p.set('author',author);if(from)p.set('from',from);if(to)p.set('to',to);p.set('sort',sort);p.set('page',String(page));p.set('pageSize',String(pageSize));return p.toString()},[dq,status,category,author,from,to,sort,page,pageSize]);
 const reset=()=>{setQ('');setDq('');setStatus('');setCategory('');setAuthor('');setFrom('');setTo('');setSort('date_desc');setPage(1)};
 const change=(f:()=>void)=>{f();setPage(1)};
 return(<div className="redaction">
 <header className="red-head"><div><p className="label">Espace de travail</p><h1>Rédaction</h1><p className="note">Articles, événements, podcasts, équipe, émissions, chiffres et programmes. Les brouillons des autres rédacteurs ne sont pas visibles.</p></div></header>
 <div className="tabs red-tabs" role="tablist" aria-label="Type de contenu">{types.map(k=><button key={k} role="tab" aria-selected={type===k} aria-pressed={type===k} onClick={()=>{setType(k);setPage(1)}}>{CFG[k].label}</button>)}</div>
 <section className="red-filters" aria-label="Recherche et filtres">
  <div className="f red-search"><label htmlFor="red-q">Recherche</label><input id="red-q" type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Titre, texte, slug…"/></div>
  <div className="f"><label htmlFor="red-status">Statut</label><select id="red-status" value={status} onChange={e=>change(()=>setStatus(e.target.value))}>{STATUS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
  {type==='news'&&<div className="f"><label htmlFor="red-cat">Rubrique</label><input id="red-cat" value={category} onChange={e=>change(()=>setCategory(e.target.value))} placeholder="ex. Campus"/></div>}
  {type==='news'&&<div className="f"><label htmlFor="red-author">Auteur</label><select id="red-author" value={author} onChange={e=>change(()=>setAuthor(e.target.value))}><option value="">Tous les auteurs</option>{authors.map(a=><option key={a.slug} value={a.slug}>{a.name}</option>)}</select></div>}
  <div className="f"><label htmlFor="red-from">Du</label><input id="red-from" type="date" value={from} onChange={e=>change(()=>setFrom(e.target.value))}/></div>
  <div className="f"><label htmlFor="red-to">Au</label><input id="red-to" type="date" value={to} onChange={e=>change(()=>setTo(e.target.value))}/></div>
  <div className="f"><label htmlFor="red-sort">Tri</label><select id="red-sort" value={sort} onChange={e=>change(()=>setSort(e.target.value))}>{SORTS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
  <div className="f"><label htmlFor="red-size">Par page</label><select id="red-size" value={pageSize} onChange={e=>change(()=>setPageSize(Number(e.target.value)))}>{PAGESIZE.map(n=><option key={n} value={n}>{n}</option>)}</select></div>
  <button type="button" className="btn line red-reset" onClick={reset}>Réinitialiser</button>
 </section>
 <Items type={type} role={role} uid={uid} query={query} page={page} onPage={setPage}/>
 </div>)}
