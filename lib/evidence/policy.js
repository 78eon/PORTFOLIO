import { imageDimensionsFromData } from 'image-dimensions'
export const LIMITS = Object.freeze({
  files: 64,
  total: 80 * 1024 * 1024,
  archive: 40 * 1024 * 1024,
  file: 10 * 1024 * 1024,
  markdown: 400 * 1024,
  manifest: 128 * 1024,
  pixels: 24000000,
})
export const TYPES = Object.freeze({
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  log: 'text/plain',
  json: 'application/json',
  pdf: 'application/pdf',
})
export function safePath(value) {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 240 ||
    /[\\\x00-\x1f\x7f:%?#]/.test(value) ||
    value.startsWith('/') ||
    value.normalize('NFC') !== value ||
    value.split('/').some((p) => !p || p === '.' || p === '..')
  )
    throw new Error('Unsafe or ambiguous package path')
  return value
}
export function fileType(name) {
  const ext = name.split('.').pop().toLowerCase()
  if (
    !TYPES[ext] ||
    /\.(exe|html?|svg|js|mjs|php|sh|bat|cmd|scr|ps1)\./i.test(name)
  )
    throw new Error(
      'Only PNG, JPEG, WebP, TXT, LOG, JSON and PDF evidence is supported',
    )
  return TYPES[ext]
}
export function validateBytes(bytes, mime) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const text = () => new TextDecoder('utf-8', { fatal: true }).decode(b)
  const valid =
    mime === 'image/png'
      ? b.length > 24 &&
        [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)
      : mime === 'image/jpeg'
        ? b.length > 4 && b[0] === 255 && b[1] === 216 && b[2] === 255
        : mime === 'image/webp'
          ? b.length > 12 &&
            String.fromCharCode(...b.slice(0, 4)) === 'RIFF' &&
            String.fromCharCode(...b.slice(8, 12)) === 'WEBP'
          : mime === 'application/pdf'
            ? String.fromCharCode(...b.slice(0, 5)) === '%PDF-'
            : mime === 'application/json'
              ? (() => {
                  JSON.parse(text())
                  return true
                })()
              : mime === 'text/plain' && !text().includes('\0')
  if (!valid)
    throw new Error('File contents do not match the supported extension')
  if (mime.startsWith('image/')) {
    const dimensions = imageDimensionsFromData(b)
    if (
      !dimensions ||
      dimensions.type !== mime.slice(6) ||
      !Number.isInteger(dimensions.width) ||
      !Number.isInteger(dimensions.height) ||
      dimensions.width < 1 ||
      dimensions.height < 1 ||
      dimensions.width * dimensions.height > LIMITS.pixels
    )
      throw new Error(
        'Image dimensions are invalid or exceed the 24-megapixel limit',
      )
  }
}
export function safeLink(url) {
  if (typeof url !== 'string' || /[\x00-\x20\\]/.test(url)) return ''
  if (/^#[\w-]+$/.test(url) || /^\/(?!\/)/.test(url)) return url
  try {
    const u = new URL(url)
    return ['https:', 'http:'].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? u.href
      : ''
  } catch {
    return ''
  }
}
export function safeImage(url) {
  const safe = safeLink(url)
  if (safe.startsWith('/') && !safe.startsWith('/api/')) return safe
  try {
    const u = new URL(safe)
    return u.protocol === 'https:' &&
      u.hostname === 'res.cloudinary.com' &&
      !/\/(authenticated|private)\//.test(u.pathname)
      ? safe
      : ''
  } catch {
    return ''
  }
}
export function scanSensitive(text) {
  const value = String(text || '')
  const blocked = [
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
    /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/,
    /\b(?:Bearer\s+[A-Za-z0-9._~+\/-]{16,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+)\b/i,
    /(?:password|api[_-]?key|api[_-]?secret|session[_-]?(?:id|token)|authorization)\s*[:=]\s*["']?(?!\[REDACTED\]|REDACTED\b|<redacted>)[A-Za-z0-9_+/.=-]{8,}/i,
  ]
  const warnings = [
    /\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})\b/,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  ]
  return {
    blocked: blocked.some((re) => re.test(value)),
    warnings: warnings.some((re) => re.test(value)),
  }
}
