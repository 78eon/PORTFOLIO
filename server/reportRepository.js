import { securityLog } from '../lib/securityLog'
import db from '../lib/db'
import { randomUUID } from 'node:crypto'
import { reportInput,reportRequest } from './reportValidation'
import { httpError } from '../lib/api/errors'
export function publicReport(row) {
 if(!row?.published || row.classification!=='public')return null
 return {id:row.id,slug:row.slug,title:row.public_title,summary:row.public_summary,report_type:row.report_type,sections:row.public_sections,ecosystem_ids:row.public_ecosystem_ids||[],findings:row.public_findings,tags:row.tags,published_at:row.published_at,updated_at:row.updated_at}
}
export async function saveReport(input,id=null) {
 reportRequest(input)
 const client=await db.connect()
 try {
  await client.query('BEGIN')
  const existing=id?(await client.query('SELECT * FROM reports WHERE id=$1 FOR UPDATE',[id])).rows[0]:null
  if(id&&!existing)throw httpError('Report not found.',404)
  if(existing&&input.revision!==existing.revision)throw httpError('Report changed in another editor. Reload before saving.',409)
  // Withdrawal must not depend on stale related IDs or legacy content validity.
  if(existing&&input.published===false&&Object.keys(input).every(key=>['revision','published'].includes(key))) {
   const result=await client.query('UPDATE reports SET published=false,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *',[id])
   await client.query('COMMIT')
   securityLog('content',{outcome:'success',operation:'withdraw',resource:'reports'})
   return result.rows[0]
  }
  const data=reportInput(input,existing)
  const reportId=id||randomUUID()
  if(!data.slug)data.slug='report-'+reportId
  // Every supplied relationship must exist; public use independently checks publication.
  if(data.related_writeups.length) {
   const related=await client.query('SELECT id FROM writeups WHERE id=ANY($1::uuid[])',[data.related_writeups])
   if(related.rowCount!==data.related_writeups.length)throw httpError('Related laboratory does not exist.')
  }
  const columns=['slug','title','report_type','status','classification','sections','public_title','public_summary','public_sections','findings','public_findings','tags','related_writeups','published','ecosystem_ids','public_ecosystem_ids']
  const json=new Set(['sections','public_sections','findings','public_findings'])
  const values=columns.map(key=>json.has(key)?JSON.stringify(data[key]):data[key])
  let result
  if(existing)result=await client.query(`UPDATE reports SET ${columns.map((key,i)=>key+'=$'+(i+1)).join(',')},revision=revision+1,updated_at=now(),published_at=CASE WHEN $14 THEN COALESCE(published_at,now()) ELSE published_at END WHERE id=$17 RETURNING *`,[...values,reportId])
  else result=await client.query(`INSERT INTO reports (${columns.join(',')},id,published_at) VALUES (${columns.map((_,i)=>'$'+(i+1)).join(',')},$17,CASE WHEN $14 THEN now() ELSE NULL END) RETURNING *`,[...values,reportId])
  await client.query('COMMIT')
  securityLog('content',{outcome:'success',operation:data.published?'publish':existing?.published?'withdraw':existing?'update':'create',resource:'reports'})
  return result.rows[0]
 }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
}
export async function relatedLabs(reportId) {
 return (await db.query(`SELECT w.id,w.slug,w.title,w.category FROM writeups w JOIN reports r ON w.id=ANY(r.related_writeups) WHERE r.id=$1 AND r.published=true AND r.classification='public' AND w.published=true ORDER BY w.title LIMIT 24`,[reportId])).rows
}
