import { securityLog } from '../securityLog'
import { randomUUID } from 'node:crypto'
import { authorize } from '../evidence/request'
import { query as validateQuery, empty } from './validation'
import { httpError, apiFailure } from './errors'
async function readJSON(req,limit) {
  if(req.body!==undefined)return req.body
  if(!req.on)return {}
  if(Number(req.headers['content-length'])>limit){req.resume();throw httpError('Request body too large.',413)}
  const raw=await new Promise((resolve,reject)=>{
    let chunks=[],size=0,settled=false
    req.on('data',chunk=>{
      size+=chunk.length
      if(size>limit){chunks=[];if(!settled){settled=true;reject(httpError('Request body too large.',413))}}
      else if(!settled)chunks.push(chunk)
    })
    req.on('end',()=>{if(!settled){settled=true;resolve(Buffer.concat(chunks))}})
    req.on('error',()=>{if(!settled){settled=true;reject(httpError('Incomplete request body.'))}})
  })
  try{return raw.length?JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)):{}}catch{throw httpError('Malformed JSON request.')}
}
export function apiRoute(handler,{methods=['GET'],authenticated=false,query=[],body,limit=8192}={}) {
  return async(req,res)=>{
    const id=randomUUID()
    const path=(req.url || '').split('?')[0]
    const resource=path.startsWith('/api/admin/evidence')||path==='/api/admin/upload-image'?'evidence':path.startsWith('/api/admin/reports')?'reports':path.startsWith('/api/admin/messages')?'contacts':path.startsWith('/api/auth/')?'auth':['notes','writeups','tags','certifications','reports'].find(name=>path.startsWith('/api/'+name))
    res.once?.('finish',()=>securityLog(res.statusCode===429?'rate_limit':resource==='evidence'&&res.statusCode>=400?'upload':'api',{outcome:res.statusCode>=500?'failure':res.statusCode>=400?'rejected':'success',operation:req.method,correlationId:id,status:res.statusCode,resource}))
    res.setHeader('X-Request-ID',id);res.setHeader('Cache-Control','private, no-store')
    const json=res.json.bind(res)
    res.json=value=>json(res.statusCode>=400&&value&&typeof value==='object'?{...value,request_id:id}:value)
    try {
      if(!methods.includes(req.method)){res.setHeader('Allow',methods.join(', '));throw httpError('Method not allowed.',405)}
      const needsAuth=typeof authenticated==='function'?authenticated(req):authenticated
      if(needsAuth&&!(await authorize(req,res,methods)))return
      const search=new URL(req.url || '/', 'http://localhost').searchParams
      if(query.includes('id') && search.has('id'))throw httpError('Route identifiers must not be repeated in the query.')
      req.query=validateQuery(req.query,query)
      if(req.method==='DELETE') {
        if(req.body!==undefined)empty(req.body)
        if(Number(req.headers['content-length'])>0 || req.headers['transfer-encoding']){req.resume?.();throw httpError('DELETE requests must not contain a body.')}
      }
      if(!['GET','HEAD','DELETE'].includes(req.method)) {
        if(typeof req.headers['content-type']!=='string'||req.headers['content-type'].split(';')[0].trim().toLowerCase()!=='application/json')throw httpError('Application/json is required.',415)
        const charset=req.headers['content-type'].match(/charset\s*=\s*"?([^";\s]+)/i)?.[1]?.toLowerCase()
        if(charset && !['utf-8','utf8'].includes(charset))throw httpError('UTF-8 JSON is required.',415)
        req.body=await readJSON(req,limit)
        if(body)req.body=body(req.body,req)
      }
      return await handler(req,res)
    }catch(error){return apiFailure(res,error)}
  }
}
