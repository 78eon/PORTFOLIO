import db from '@/lib/db'
import { rateLimit, getIP } from '@/lib/rateLimit'
import { apiRoute } from '@/lib/api/http'
import { contact } from '@/lib/api/validation'
import { httpError } from '@/lib/api/errors'
export const config = { api: { bodyParser: false } }
export default apiRoute(async(req,res)=>{
  if(await rateLimit(getIP(req),{scope:'contact',max:3,windowMs:3600000})){
    res.setHeader('Retry-After','3600');throw httpError('Too many messages. Please wait an hour.',429)
  }
  const {name,email,message}=req.body
  await db.query('INSERT INTO contacts(name,email,message) VALUES($1,$2,$3)',[name,email,message])
  res.status(201).json({ok:true})
},{methods:['POST'],body:contact,limit:16384})
