import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'
import { getAdminUser } from '@/lib/admin'

// Login via Supabase Auth (define os cookies de sessão).
export async function POST(req: NextRequest) {
  const { email, password } = await req.json()
  const supabase = await supabaseServer()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    return NextResponse.json({ error: 'Email ou senha inválidos' }, { status: 401 })
  }
  const admin = await getAdminUser()
  return NextResponse.json({ ok: true, redirect_to: admin ? '/admin' : '/dashboard' })
}
