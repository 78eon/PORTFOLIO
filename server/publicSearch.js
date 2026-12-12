import { ECOSYSTEM_IDS } from '../lib/ecosystem/ids'
import db from '../lib/db'
import { text,enumeration,invalid } from '../lib/api/validation'
export function searchInput(input={}) {
 const allowed=['q','type','category','tag','difficulty','report_type','offset','ecosystem']
 for(const key of Object.keys(input))if(!allowed.includes(key))invalid('Unsupported search parameter.')
 const result={}
 for(const key of allowed)if(input[key]!==undefined)result[key]=text(input[key],key,key==='q'?100:100).trim()
 if(result.ecosystem)enumeration(result.ecosystem,'ecosystem classification',ECOSYSTEM_IDS)
 if(result.type)enumeration(result.type,'content type',['labs','reports','notes'])
 if(result.offset&&!/^\d{1,5}$/.test(result.offset))invalid('Invalid offset.')
 return result
}
export async function publicSearch(input={}) {
 const filters=searchInput(input)
 const literal=value=>'%'+value.replace(/[\\%_]/g,'\\$&')+'%'
 const {rows}=await db.query(`SELECT * FROM (
 SELECT 'labs'::text AS type,slug,title,overview AS summary,COALESCE(lab_details->>'category',category) AS category,tags,difficulty,''::text AS report_type,created_at,ecosystem_ids FROM writeups WHERE published=true
 UNION ALL SELECT 'notes',slug,title,summary,category,tools_used AS tags,'' AS difficulty,'' AS report_type,created_at,ecosystem_ids FROM notes WHERE published=true
 UNION ALL SELECT 'reports',slug,public_title,public_summary,'' AS category,tags,'' AS difficulty,report_type,created_at,public_ecosystem_ids AS ecosystem_ids FROM reports WHERE published=true AND classification='public'
 ) public_content WHERE ($1='' OR title ILIKE $2 OR summary ILIKE $2) AND ($3='' OR type=$3) AND ($4='' OR category=$4) AND ($5='' OR $5=ANY(tags)) AND ($6='' OR difficulty=$6) AND ($7='' OR report_type=$7) AND ($9='' OR $9=ANY(ecosystem_ids)) ORDER BY created_at DESC,type,slug LIMIT 21 OFFSET $8`,[filters.q||'',literal(filters.q||''),filters.type||'',filters.category||'',filters.tag||'',filters.difficulty||'',filters.report_type||'',Number(filters.offset||0),filters.ecosystem||''])
 return {results:rows.slice(0,20),has_more:rows.length>20,offset:Number(filters.offset||0)}
}
