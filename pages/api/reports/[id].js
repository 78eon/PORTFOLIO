import db from '@/lib/db'
import { apiRoute } from '@/lib/api/http'
import { publicReport } from '@/server/reportRepository'
import { httpError } from '@/lib/api/errors'
export default apiRoute(async(req,res)=>{
 const row=(await db.query("SELECT * FROM reports WHERE id=$1 AND published=true AND classification='public'",[req.query.id])).rows[0]
 if(!row)throw httpError('Report not found.',404)
 res.json(publicReport(row))
},{query:['id']})
