import { mfaConfiguration } from './mfa'
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import db from './db'
const scrypt = promisify(crypto.scrypt)
export const SESSION_SECONDS = 86400
const HASH_PATTERN = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/

export function authConfigured() {
  try{mfaConfiguration()}catch{return false}
  return HASH_PATTERN.test(process.env.ADMIN_PASSWORD_HASH || '') &&
    /^[a-f0-9]{64,}$/.test(process.env.SESSION_SECRET || '')
}
export function credentialVersion() {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET)
    .update(process.env.ADMIN_PASSWORD_HASH+'|'+mfaConfiguration().fingerprint).digest('hex')
}
function tokenHash(token) {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET).update(token).digest('hex')
}
export async function verifyPassword(password) {
  if (!authConfigured() || typeof password !== 'string' || !password || password.length > 1024) return false
  const [, salt, expected] = process.env.ADMIN_PASSWORD_HASH.match(HASH_PATTERN)
  const actual = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
  return crypto.timingSafeEqual(actual, Buffer.from(expected, 'hex'))
}
function cookieToken(req) {
  const cookie = req.cookies?.get ? req.cookies.get('admin_session')?.value : req.cookies?.admin_session
  return typeof cookie === 'string' && /^[a-f0-9]{64}$/.test(cookie) ? cookie : null
}
export async function makeToken(client=db) {
  if (!authConfigured()) throw new Error('Admin authentication is not configured')
  const token = crypto.randomBytes(32).toString('hex')
  await client.query('INSERT INTO admin_sessions(token_hash,credential_version) VALUES($1,$2)', [tokenHash(token), credentialVersion()])
  return token
}
export async function checkAuth(req, { throwOnUnavailable = false } = {}) {
  const token = cookieToken(req)
  if (!token || !authConfigured()) return false
  try {
    const { rows } = await db.query(
      `UPDATE admin_sessions SET last_seen_at=NOW()
       WHERE token_hash=$1 AND credential_version=$2 AND expires_at>NOW()
       AND last_seen_at>NOW()-INTERVAL '30 minutes' RETURNING token_hash`,
      [tokenHash(token), credentialVersion()],
    )
    return rows.length === 1
  } catch {
    if (throwOnUnavailable) throw Object.assign(new Error('Authentication temporarily unavailable.'), { status: 503, expose: true })
    // Missing migrations and database outages never grant access.
    return false
  }
}
export async function revokeSession(req,client=db) {
  const token = cookieToken(req)
  if (token && authConfigured()) await client.query('DELETE FROM admin_sessions WHERE token_hash=$1', [tokenHash(token)])
}
export function sessionCookie(token, clear = false) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `admin_session=${clear ? '' : token}; HttpOnly; Path=/; Max-Age=${clear ? 0 : SESSION_SECONDS}; SameSite=Strict${secure}`
}
