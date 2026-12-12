import db from '@/lib/db'
import { apiRoute } from '@/lib/api/http'
import { saveReport } from '@/server/reportRepository'
import { rateLimit,getIP } from '@/lib/rateLimit'
import { httpError } from '@/lib/api/errors'
export const config={api:{bodyParser:false}}
export default apiRoute(async(req,res)=>{
 if(req.method==='GET')return res.json((await db.query('SELECT id,title,report_type,status,classification,published,revision,updated_at FROM reports ORDER BY updated_at DESC LIMIT 200')).rows)
 if(await rateLimit(getIP(req),{scope:'report-mutation',max:120,windowMs:3600000}))throw httpError('Too many report changes.',429)
 return res.status(201).json(await saveReport(req.body))
},{methods:['GET','POST'],authenticated:true,limit:950000})
