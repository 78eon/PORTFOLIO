import { contentPolicy } from './lib/csp.mjs'
/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production'
if (isProd && process.argv[2] === 'build' && !process.argv.includes('--webpack'))
  throw new Error('The enforced production CSP requires the external Webpack bootstrap. Use npm run build (next build --webpack).')

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  async rewrites() {
    const adminPath = (process.env.ADMIN_PATH || 'admin').trim()
    if (adminPath === 'admin') return []
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(adminPath) || ['api', 'login', 'notes', 'writeups', 'privacy', 'lab', 'labs', 'reports', '_next'].includes(adminPath))
      throw new Error('ADMIN_PATH must be a non-reserved lowercase route segment')
    return [
      { source: `/${adminPath}`, destination: '/admin' },
      { source: `/${adminPath}/:path*`, destination: '/admin/:path*' },
    ]
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          ...(isProd ? [
            { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
            // Image-host narrowing is evaluation only until legacy hosts are inventoried.
            { key: 'Content-Security-Policy-Report-Only', value: contentPolicy(true, true) },
          ] : []),
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: contentPolicy(isProd),
          },
        ],
      },
    ]
  },
}

export default nextConfig
