import { securityLog } from '@/lib/securityLog'
import { empty } from '@/lib/api/validation'
import { apiRoute } from '@/lib/api/http'
import { revokeSession, sessionCookie } from '@/lib/authGuard'
import { sameOriginJson } from '@/lib/requestSecurity'
async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end() }
  if (!sameOriginJson(req, res)) return
  try {
    await revokeSession(req)
    securityLog('logout',{outcome:'success',operation:'POST',correlationId:res.getHeader?.('X-Request-ID')})
    res.setHeader('Set-Cookie', sessionCookie('', true))
    return res.json({ ok: true })
  } catch {
    return res.status(503).json({ error: 'Logout unavailable. Try again.' })
  }
}

export const config = { api: { bodyParser: false } }

export default apiRoute(handler, { methods:['POST'], body:empty, limit:1024 })
