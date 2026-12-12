import { securityLog } from '../securityLog'
import { checkAuth } from '../authGuard'
import { sameOriginJson } from '../requestSecurity'
export async function authorize(req, res, methods = ['POST']) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '))
    res.status(405).json({ error: 'Method not allowed' })
    return false
  }
  if (!(await checkAuth(req, { throwOnUnavailable: true }))) {
    securityLog('authorization',{outcome:'rejected',operation:req.method,correlationId:res.getHeader?.('X-Request-ID'),status:401})
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }
  if (req.method !== 'GET' && !sameOriginJson(req, res)) return false
  return true
}
export { apiFailure as failure } from '../api/errors'
export { httpError as problem } from '../api/errors'
