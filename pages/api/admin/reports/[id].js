import { securityLog } from '@/lib/securityLog'
import db from '@/lib/db'
import { apiRoute } from '@/lib/api/http'
import { saveReport } from '@/server/reportRepository'
import { rateLimit,getIP } from '@/lib/rateLimit'
import { httpError } from '@/lib/api/errors'
export const config={api:{bodyParser:false}}
export default apiRoute(async(req,res)=>{
 const id=req.query.id
 if(req.method==='GET') {
  const row=(await db.query('SELECT * FROM reports WHERE id=$1',[id])).rows[0]
  if(!row)throw httpError('Report not found.',404)
  return res.json(row)
 }
 if(await rateLimit(getIP(req),{scope:'report-mutation',max:120,windowMs:3600000}))throw httpError('Too many report changes.',429)
 if(req.method==='PATCH')return res.json(await saveReport(req.body,id))
 const result=await db.query('DELETE FROM reports WHERE id=$1 RETURNING id',[id])
 if(!result.rowCount)throw httpError('Report not found.',404)
 securityLog('content',{outcome:'success',operation:'delete',resource:'reports',correlationId:res.getHeader?.('X-Request-ID')})
 return res.json({ok:true})
},{methods:['GET','PATCH','DELETE'],authenticated:true,query:['id'],limit:950000})
