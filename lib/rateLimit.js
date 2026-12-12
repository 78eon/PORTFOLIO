import { isIP } from 'node:net'
import db from './db'

export async function rateLimit(ip, { max, windowMs, scope = 'contact' }) {
  const resetAt = new Date(Date.now() + windowMs)
  try {
    const { rows } = await db.query(
      `INSERT INTO rate_limits (ip, count, reset_at)
       VALUES ($1, 1, $2)
       ON CONFLICT (ip) DO UPDATE SET
         count    = CASE WHEN rate_limits.reset_at < NOW() THEN 1
                         ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at < NOW() THEN $2
                         ELSE rate_limits.reset_at END
       RETURNING count`,
      [`${scope}:${ip}`, resetAt]
    )
    return rows[0].count > max
  } catch {
    throw new Error('Rate limiter unavailable')
  }
}

export function getIP(req) {
  // Trust only the deployment-owned Vercel header when running on Vercel.
  // Generic x-forwarded-for is caller-controlled on a direct local server.
  const forwarded = process.env.VERCEL === '1' ? req.headers['x-vercel-forwarded-for'] : null
  const value = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.socket?.remoteAddress
  return isIP(value || '') ? value : 'unknown'
}
