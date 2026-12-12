import Link from 'next/link'
import { selectedSpecimens } from '@/lib/ecosystem/registry'
import Specimen from './Specimen'
export default function EcosystemMarks({ids,compact=false}) {
 const items=selectedSpecimens(ids)
 if(!items.length)return null
 return <aside className={`ecosystem-context ${compact?'is-compact':''}`} aria-label="Optional NEON ecosystem classifications"><p className="ecosystem-context-label">NEON ecosystem · supplementary metaphors</p><div className="ecosystem-marks">{items.map(item=><Link href={`/ecosystem/${item.id}`} className="ecosystem-mark" key={item.id}><Specimen id={item.id} compact decorative/><span><strong>{item.category}</strong><small>{item.name}</small></span></Link>)}</div></aside>
}
