import db from '@/lib/db'
import { apiRoute } from '@/lib/api/http'
export default apiRoute(async(req,res)=>res.json((await db.query("SELECT id,slug,public_title AS title,public_summary AS summary,report_type,tags,published_at FROM reports WHERE published=true AND classification='public' ORDER BY updated_at DESC LIMIT 100")).rows))
