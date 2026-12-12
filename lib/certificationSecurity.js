import { safeLink } from './evidence/policy'
export function publicCertification(cert) {
  const fields = ['id', 'created_at', 'name', 'issuer', 'issue_date', 'expiry_date', 'sort_order']
  const safe = Object.fromEntries(fields.filter(key => Object.hasOwn(cert, key)).map(key => [key, cert[key]]))
  return { ...safe, credential_url: safeLink(cert.credential_url),
    badge_url: /^https:\/\//.test(safeLink(cert.badge_url)) ? safeLink(cert.badge_url) : '' }
}
export function validCertificationUrls(body) {
  return ['credential_url', 'badge_url'].every((key) => !body[key] ||
    (typeof body[key] === 'string' && body[key].length <= 2048 &&
      (key === 'badge_url' ? /^https:\/\//.test(safeLink(body[key])) : !!safeLink(body[key]))))
}
