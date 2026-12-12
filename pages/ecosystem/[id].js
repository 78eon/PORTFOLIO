import Head from 'next/head'
import PublicFrame from '@/components/layout/PublicFrame'
import FieldGuide from '@/components/ecosystem/FieldGuide'
import { SPECIMENS,specimen } from '@/lib/ecosystem/registry'
export function getStaticPaths(){return {paths:SPECIMENS.map(s=>({params:{id:s.id}})),fallback:false}}
export function getStaticProps({params}){const s=specimen(params.id);return s?{props:{id:s.id,name:s.name,category:s.category}}:{notFound:true}}
export default function SpecimenPage({id,name,category}){return <PublicFrame><Head><title>{name} — {category} | NEON Ecosystem</title><meta name="description" content={`NEON’s ${name.toLowerCase()} metaphor for ${category.toLowerCase()}, with illustrative scenarios and verification guidance.`}/></Head><FieldGuide initialId={id}/></PublicFrame>}
