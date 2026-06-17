import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminCredentials, signToken } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { email, password } = await req.json()

  const valid = await verifyAdminCredentials(email, password)
  if (!valid) {
    return NextResponse.json({ error: 'Credenciais inválidas' }, { status: 401 })
  }

  const token = await signToken({ email, role: 'admin' })

  const response = NextResponse.json({ ok: true })
  response.cookies.set('l2p_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 12 // 12h
  })
  return response
}
