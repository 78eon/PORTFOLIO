import { securityLog } from './securityLog'
// Publication is evaluated on every server request; never serve stale on error.
export function publicPage(load) {
  return async function getServerSideProps(context) {
    for(const key of ['Cache-Control','CDN-Cache-Control','Vercel-CDN-Cache-Control'])
      context.res.setHeader(key,'private, no-store, max-age=0, must-revalidate')
    try { return await load(context) }
    catch {
      securityLog('database',{outcome:'failure',operation:'GET',status:503})
      context.res.statusCode=503
      return {props:{unavailable:true}}
    }
  }
}
