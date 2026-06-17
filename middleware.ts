import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret')

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Rotas protegidas
  const protectedPaths = ['/dashboard', '/orders', '/new-order']
  const isProtected = protectedPaths.some(p => pathname.startsWith(p))

  if (!isProtected) return NextResponse.next()

  const token = request.cookies.get('l2p_token')?.value
  if (!token) return NextResponse.redirect(new URL('/login', request.url))

  try {
    await jwtVerify(token, SECRET)
    return NextResponse.next()
  } catch {
    return NextResponse.redirect(new URL('/login', request.url))
  }
}

export const config = {
  matcher: ['/dashboard/:path*', '/orders/:path*', '/new-order/:path*']
}
