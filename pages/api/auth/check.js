import { createLoginSession } from '@/server/authenticate'
import { securityLog } from '@/lib/securityLog'
import { credentials } from '@/lib/api/validation'
import { apiRoute } from '@/lib/api/http'
import { verifyPassword, authConfigured, sessionCookie } from '@/lib/authGuard'
import { rateLimit, getIP } from '@/lib/rateLimit'
import { sameOriginJson } from '@/lib/requestSecurity'
export const config = { api: { bodyParser: false } }
async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end() }
  if (!sameOriginJson(req, res)) return
  if (!authConfigured()) return res.status(503).json({ error: 'Authentication unavailable' })
  try {
    if (await rateLimit(getIP(req), { scope: 'auth', max: 5, windowMs: 15 * 60 * 1000 })) {
      res.setHeader('Retry-After', '900')
      return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
    }
    if (!(await verifyPassword(req.body?.password))) { securityLog('authentication',{outcome:'rejected',operation:'POST',correlationId:res.getHeader?.('X-Request-ID')}); return res.status(401).json({ error: 'Invalid credentials' }) }
    // Rotate a current session rather than retaining a caller-supplied identifier.
    const token = await createLoginSession(req,req.body)
    if(!token){securityLog('authentication',{outcome:'rejected',operation:'POST',correlationId:res.getHeader?.('X-Request-ID')});return res.status(401).json({error:'Invalid credentials'})}
    res.setHeader('Set-Cookie', sessionCookie(token))
    securityLog('authentication',{outcome:'success',operation:'POST',correlationId:res.getHeader?.('X-Request-ID')})
    return res.json({ ok: true })
  } catch {
    return res.status(503).json({ error: 'Authentication unavailable. Try again later.' })
  }
}

export default apiRoute(handler, { methods:['POST'], body:credentials, limit:4096 })
