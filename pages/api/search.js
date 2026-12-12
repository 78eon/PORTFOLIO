import { apiRoute } from '@/lib/api/http'
import { publicSearch } from '@/server/publicSearch'
export default apiRoute(async(req,res)=>res.json(await publicSearch(req.query)),{query:['q','type','category','tag','difficulty','report_type','offset','ecosystem']})
