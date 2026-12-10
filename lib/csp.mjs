// Pages Router production uses external Webpack bootstraps; no executable inline JS.
export function contentPolicy(production, restrictedImages = false) {
  return [
    "default-src 'self'",
    production ? "script-src 'self'" : "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
    production ? "script-src-attr 'none'" : '',
    "style-src 'self' 'unsafe-inline'",
    restrictedImages ? "img-src 'self' data: blob: https://res.cloudinary.com" : "img-src 'self' data: blob: https:",
    "font-src 'self'",
    production ? "connect-src 'self' https://api.cloudinary.com" : "connect-src 'self' https://api.cloudinary.com ws: wss:",
    "worker-src 'self'",
    "media-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    production ? 'upgrade-insecure-requests' : '',
  ].filter(Boolean).join('; ')
}
