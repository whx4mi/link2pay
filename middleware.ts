import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED = ['/dashboard', '/orders', '/new-order', '/onboarding', '/products', '/settings', '/admin', '/assinatura']

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        }
      }
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const { pathname } = request.nextUrl
  const isProtected = PROTECTED.some(p => pathname.startsWith(p))

  if (isProtected && !user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Área de admin da plataforma: fonte da verdade é platform_admins
  // (o usuário lê a própria linha via RLS). ADMIN_EMAILS é só fallback de bootstrap.
  if (pathname.startsWith('/admin')) {
    if (!user) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    const { data: adminRow } = await supabase
      .from('platform_admins')
      .select('active')
      .eq('user_id', user.id)
      .maybeSingle()
    let isAdmin = !!adminRow?.active
    if (!isAdmin && user.email) {
      const bootstrap = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map(e => e.trim().toLowerCase())
        .filter(Boolean)
      isAdmin = bootstrap.includes(user.email.toLowerCase())
    }
    if (!isAdmin) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }

  if (user && isProtected && !pathname.startsWith('/admin')) {
    const { data: store } = await supabase
      .from('stores')
      .select('id, plan, pro_until, suspended')
      .eq('owner_id', user.id)
      .maybeSingle()
    const hasStore = !!store
    if (!hasStore && !pathname.startsWith('/onboarding')) {
      return NextResponse.redirect(new URL('/onboarding', request.url))
    }
    if (hasStore && pathname.startsWith('/onboarding')) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
    // Bloqueio de acesso: trial expirado / assinatura inativa / suspenso.
    // Enquanto sem acesso, só a tela /assinatura fica disponível.
    if (hasStore && !pathname.startsWith('/assinatura')) {
      const active = !store!.suspended && store!.plan === 'pro'
        && (!store!.pro_until || new Date(store!.pro_until as string) > new Date())
      if (!active) {
        return NextResponse.redirect(new URL('/assinatura', request.url))
      }
    }
  }

  return response
}

export const config = {
  matcher: ['/dashboard/:path*', '/orders/:path*', '/new-order/:path*', '/onboarding/:path*', '/products/:path*', '/settings/:path*', '/admin/:path*', '/assinatura/:path*']
}
