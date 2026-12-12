import { useId,useState } from 'react'
import { SPECIMENS,selectedSpecimens } from '@/lib/ecosystem/registry'
import { MAX_ECOSYSTEM_IDS } from '@/lib/ecosystem/ids'
import Specimen from './Specimen'
export default function ClassificationSelector({value=[],onChange,label='Optional ecosystem classifications'}) {
 const id=useId(),[query,setQuery]=useState('')
 const chosen=selectedSpecimens(value),ids=chosen.map(s=>s.id)
 const visible=SPECIMENS.filter(s=>`${s.name} ${s.category}`.toLowerCase().includes(query.toLowerCase()))
 function toggle(item){onChange(ids.includes(item)?ids.filter(s=>s!==item):[...ids,item].slice(0,MAX_ECOSYSTEM_IDS))}
 return <fieldset className="classification-selector"><legend>{label}</legend><p id={`${id}-hint`}>Supplementary NEON metaphors, not severity or industry classifications. Select up to {MAX_ECOSYSTEM_IDS}, or leave unclassified. Nothing is assigned automatically.</p><p className="classification-state" aria-live="polite">{chosen.length?`${chosen.length} selected`:'Unclassified — no illustration will be displayed.'}</p>{chosen.length>0&&<div className="classification-selected">{chosen.map(s=><button key={s.id} type="button" onClick={()=>toggle(s.id)} aria-label={`Remove ${s.name}: ${s.category}`}><Specimen id={s.id} compact decorative/><span>{s.category}<small>Remove {s.name}</small></span></button>)}</div>}<details><summary>Browse classifications and previews</summary><label htmlFor={`${id}-search`}>Search by animal or security meaning</label><input id={`${id}-search`} type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-describedby={`${id}-hint`}/><div className="classification-options">{visible.map(s=><label key={s.id}><input type="checkbox" checked={ids.includes(s.id)} disabled={!ids.includes(s.id)&&ids.length>=MAX_ECOSYSTEM_IDS} onChange={()=>toggle(s.id)}/><Specimen id={s.id} compact decorative/><span>{s.category}<small>{s.name}</small></span></label>)}</div>{visible.length===0&&<p role="status">No classifications match. Try another security term or animal name.</p>}</details></fieldset>
}
