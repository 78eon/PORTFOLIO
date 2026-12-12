import { specimen } from '@/lib/ecosystem/registry'
/** Trusted static SVG documents; no user SVG markup or shared DOM identifiers. */
export default function Specimen({ id, compact=false, decorative=false, className='', priority=false }) {
 const item=specimen(id)
 if(!item)return null
 return <picture className={`ecosystem-art ${className}`}><source media="print" srcSet={item.monochromeAsset}/><img src={compact?item.compactAsset:item.asset} alt={decorative?'':item.description} width="500" height="500" loading={priority?'eager':'lazy'} decoding="async" fetchPriority={priority?'high':undefined}/></picture>
}
