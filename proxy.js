import { NextResponse } from 'next/server'

import { checkAuth } from './lib/authGuard'

export async function proxy(request) {
  const { pathname } = request.nextUrl
  const adminPath = (process.env.ADMIN_PATH || 'admin').trim()

  if (adminPath !== 'admin' && (pathname === '/admin' || pathname.startsWith('/admin/'))) {
    return new NextResponse(null, { status: 404 })
  }

  const isSecretAdmin =
    pathname === `/${adminPath}` || pathname.startsWith(`/${adminPath}/`)
  const isApiAdmin = pathname.startsWith('/api/admin/')

  if (isSecretAdmin || isApiAdmin) {
    let authorized
    try { authorized = await checkAuth(request, { throwOnUnavailable: true }) }
    catch {
      const id = crypto.randomUUID()
      return NextResponse.json({ error: 'Authentication temporarily unavailable.', request_id: id }, { status: 503, headers: { 'Cache-Control': 'private, no-store', 'X-Request-ID': id } })
    }
    if (!authorized) {
      if (isApiAdmin) {
        const id = crypto.randomUUID()
        return NextResponse.json(
          { error: 'Unauthorized', request_id: id },
          { status: 401, headers: { 'Cache-Control': 'private, no-store', 'X-Request-ID': id } },
        )
      }
      const url = new URL('/login', request.url)
      url.searchParams.set('from', pathname)
      return NextResponse.redirect(url)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|\\.well-known).*)',
  ],
}
