import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const { email, password } = await req.json()
  if (!email || !password || password.length < 6) {
    return NextResponse.json({ error: 'Email válido e senha de 6+ caracteres' }, { status: 400 })
  }
  const supabase = await supabaseServer()
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
  // Se a confirmação de email estiver desligada, já vem sessão -> onboarding direto.
  const needsConfirmation = !data.session
  return NextResponse.json({ ok: true, needsConfirmation })
}
