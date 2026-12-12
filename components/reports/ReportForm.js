import ClassificationSelector from '@/components/ecosystem/ClassificationSelector'
import { humanLabel } from '@/lib/content/presentation'
import { useState,useEffect } from 'react'
import Link from 'next/link'
import { adminRequest } from '@/lib/adminRequest'
import { emptyReport,REPORT_TYPES,SEVERITIES,FINDING_FIELDS,templateSections } from '@/lib/reports/contracts'
const cls='block w-full border border-[var(--border)] rounded p-2 bg-[var(--background)] text-[var(--text)] my-2'
export function FindingEditor({value,onChange}) {
 const [expanded,setExpanded]=useState(false)
 return <fieldset className="finding-editor"><legend>Finding</legend>{['title','severity',...(expanded?FINDING_FIELDS.filter(k=>!['title','severity'].includes(k)):['description','recommendation'])].map(key=><label key={key} className="block my-2">{humanLabel(key)}{key==='severity'?<select className={cls} value={value[key]||'not-rated'} onChange={e=>onChange({...value,[key]:e.target.value})}>{SEVERITIES.map(v=><option key={v}>{v}</option>)}</select>:key==='cvss_score'?<input className={cls} type="number" min="0" max="10" step="0.1" value={value[key]??''} onChange={e=>onChange({...value,[key]:e.target.value===''?null:Number(e.target.value)})}/>:<textarea className={cls} value={Array.isArray(value[key])?value[key].join('\n'):value[key]||''} onChange={e=>onChange({...value,[key]:key==='references'?e.target.value.split('\n').filter(Boolean):e.target.value})} />}</label>)}<button type="button" onClick={()=>setExpanded(!expanded)}>{expanded?'Fewer fields':'Vulnerability, audit and retest fields'}</button></fieldset>
}
export default function ReportForm({initial,adminPath}) {
 const [form,setForm]=useState(()=>initial||emptyReport())
 const [saved,setSaved]=useState(()=>JSON.stringify(initial||emptyReport()))
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const [review,setReview]=useState(false),[sensitive,setSensitive]=useState(false)
 const dirty=JSON.stringify(form)!==saved
 useEffect(()=>{
  const warn=e=>{if(dirty){e.preventDefault();e.returnValue=''}}
  const navigate=e=>{const link=e.target.closest?.('a[href]');if(dirty&&link&&!link.hash&&!link.target&&!window.confirm('You have unsaved report changes. Leave without saving?')){e.preventDefault();e.stopPropagation()}}
  window.addEventListener('beforeunload',warn);document.addEventListener('click',navigate,true)
  return()=>{window.removeEventListener('beforeunload',warn);document.removeEventListener('click',navigate,true)}
 },[dirty])
 const set=(key,value)=>{setForm(f=>({...f,[key]:value}));setMessage('');setReview(false)}
 async function save(published) {
  if(!published&&form.published&&!window.confirm('Withdraw the public edition? Unsaved edits will remain in this editor until you save the draft. Downloaded copies cannot be recalled.'))return
  if(published&&!review){setError('Review the public edition before publication.');return}
  if(published&&!window.confirm('Publish only the separately authored public edition? Copies cannot be recalled after download.'))return
  setBusy(true);setError('');setMessage('')
  try {
   const withdrawing=!published&&form.published
   const writable=Object.fromEntries(Object.keys(emptyReport()).map(key=>[key,form[key]]))
   const payload=withdrawing?{revision:form.revision,published:false}:{...Object.fromEntries(Object.keys(emptyReport()).map(key=>[key,form[key]])),...(form.revision?{revision:form.revision}:{}),published,security_reviewed:review,sensitive_details_reviewed:sensitive}
   const row=await adminRequest('/api/admin/reports'+(form.id?'/'+form.id:''),{method:form.id?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
   setForm(withdrawing?{...row,...writable,published:false,revision:row.revision}:row);setSaved(JSON.stringify(row));setMessage(withdrawing?'Public edition withdrawn. Unsaved edits remain in this editor; save the private draft to persist them.':published?'Public edition published.':'Private draft saved; public access is disabled.');setReview(false)
  }catch(error){setError(error.message)}finally{setBusy(false)}
 }
 function sections(key) {return <fieldset id={key==='sections'?'working-sections':'public-sections'} className="editor-section"><legend>{key==='sections'?'Private working sections':'Sanitised public sections'}</legend>{form[key].map((section,i)=><div key={i} className="my-4"><label className="block">Section title<input className={cls} value={section.title} onChange={e=>set(key,form[key].map((v,j)=>j===i?{...v,title:e.target.value}:v))}/></label><label className="block">Markdown<textarea rows={6} className={cls} value={section.content} onChange={e=>set(key,form[key].map((v,j)=>j===i?{...v,content:e.target.value}:v))}/></label><button type="button" onClick={()=>set(key,form[key].filter((_,j)=>j!==i))}>Remove section {i+1}</button>{i>0&&<button type="button" className="ml-4" onClick={()=>{const items=[...form[key]];[items[i-1],items[i]]=[items[i],items[i-1]];set(key,items)}}>Move up</button>}</div>)}<button type="button" onClick={()=>set(key,[...form[key],{title:'',content:''}])}>Add section</button></fieldset>}
 function findings(key) {return <fieldset id={key==='findings'?'working-findings':'public-findings'} className="editor-section"><legend>{key==='findings'?'Private working findings':'Approved public findings — author separately'}</legend>{form[key].map((finding,i)=><div key={i}><FindingEditor value={finding} onChange={value=>set(key,form[key].map((v,j)=>j===i?value:v))}/><button type="button" onClick={()=>set(key,form[key].filter((_,j)=>j!==i))}>Remove finding {i+1}</button></div>)}<button type="button" onClick={()=>set(key,[...form[key],{title:'',severity:'not-rated',description:'',recommendation:''}])}>Add {key==='findings'?'private':'public'} finding</button></fieldset>}
 return <form onSubmit={e=>{e.preventDefault();save(false)}} className="report-editor">
 <aside role="note" className="report-policy">Development reporting workspace: not approved for confidential client assessments. Public-hosted media does not inherit draft privacy. No embedded images or sensitive file uploads are supported. Exports leave the application access-control boundary.</aside>
 <div className="editor-identity"><h2>{form.title||'Untitled report'}</h2><p><span className="state-label">{form.published?'Public edition published':'Private / unpublished'}</span><span className="save-indicator">{dirty?'Unsaved changes':'Saved state'}</span></p></div>
 <nav className="editor-section-nav" aria-label="Report editor sections"><a href="#report-details">Details</a><a href="#working-sections">Working content</a><a href="#working-findings">Private findings</a><a href="#public-edition">Public edition</a><a href="#publication-controls">Save &amp; publish</a></nav>
 {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 <label id="report-details" className="block mt-4">Private working title<input required maxLength={250} className={cls} value={form.title} onChange={e=>set('title',e.target.value)}/></label>
 <label className="block">Report type<select className={cls} value={form.report_type} onChange={e=>set('report_type',e.target.value)}>{REPORT_TYPES.map(type=><option key={type}>{type}</option>)}</select></label>
 <button type="button" onClick={()=>{if(window.confirm('Replace private section headings and content with an empty template?'))set('sections',templateSections(form.report_type))}}>Apply empty template</button>
 <label className="block">Assessment status<select className={cls} value={form.status} onChange={e=>set('status',e.target.value)}>{['draft','in-progress','complete'].map(s=><option key={s}>{s}</option>)}</select></label>
 <label className="block">Classification<select className={cls} value={form.classification} onChange={e=>set('classification',e.target.value)}>{['private','restricted','public'].map(s=><option key={s}>{s}</option>)}</select></label>
 <ClassificationSelector label="Private working ecosystem classifications" value={form.ecosystem_ids||[]} onChange={value=>set('ecosystem_ids',value)}/>{sections('sections')}{findings('findings')}
 <h2 id="public-edition" className="public-edition-heading">Separate public edition</h2><p>Nothing is copied from the working report automatically. Check all identifiers, evidence, links and findings before publishing.</p>
 <label className="block">Public title<input maxLength={250} className={cls} value={form.public_title} onChange={e=>set('public_title',e.target.value)}/></label>
 <label className="block">Stable public slug<input disabled={Boolean(form.published_at)} className={cls} value={form.slug} onChange={e=>set('slug',e.target.value)}/></label>
 <label className="block">Public summary<textarea className={cls} value={form.public_summary} onChange={e=>set('public_summary',e.target.value)}/></label>
 <label className="block">Public tags, comma separated<input className={cls} value={form.tags.join(',')} onChange={e=>set('tags',e.target.value.split(',').map(v=>v.trim()).filter(Boolean))}/></label>
 <label className="block">Related laboratory IDs, comma separated<input className={cls} value={form.related_writeups.join(',')} onChange={e=>set('related_writeups',e.target.value.split(',').map(v=>v.trim()).filter(Boolean))}/></label>
 <ClassificationSelector label="Public edition ecosystem classifications — author separately" value={form.public_ecosystem_ids||[]} onChange={value=>set('public_ecosystem_ids',value)}/>{sections('public_sections')}{findings('public_findings')}
 <label className="block"><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/> I reviewed and approved this public edition for disclosure.</label>
 <label className="block"><input type="checkbox" checked={sensitive} onChange={e=>setSensitive(e.target.checked)}/> I reviewed potentially personal or private-network details.</label>
 <p className="publication-explanation">{form.published?'A public edition is live. Publish reviewed changes, or explicitly withdraw it to save privately.':'Saving a draft keeps it unpublished. Publication requires a separately reviewed public edition.'}</p><div id="publication-controls" className="editor-actions"><button className="button button-outline" disabled={busy} type="submit">{busy?'Saving…':form.published?'Withdraw public edition':'Save private draft'}</button><button className="button button-primary" disabled={busy} type="button" onClick={()=>save(true)}>Publish public edition</button>{form.id&&<Link href={`/${adminPath}/reports/${form.id}/preview`}>Preview saved report</Link>}</div>
 </form>
}
