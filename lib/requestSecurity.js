export function sameOriginJson(req, res) {
  let valid = false
  try {
    const origin = new URL(req.headers.origin)
    const secure = req.socket?.encrypted ||
      (process.env.VERCEL === '1' && req.headers['x-forwarded-proto'] === 'https')
    valid = ['http:', 'https:'].includes(origin.protocol) &&
      origin.origin === `${secure ? 'https' : 'http'}://${req.headers.host}`
  } catch {}
  const mediaType = (typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : '').split(';')[0].trim().toLowerCase()
  if (!valid || req.headers['sec-fetch-site'] === 'cross-site') {
    res.status(403).json({ error: 'Same-origin JSON request required' })
    return false
  }
  if (req.method !== 'DELETE' && mediaType !== 'application/json') {
    res.status(415).json({ error: 'Application/json is required' }); return false
  }
  return true
}
