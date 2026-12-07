import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (typeof body?.password !== 'string' || body.password.length < 8 || body.password.length > 72) return NextResponse.json({ error: 'Use uma senha entre 8 e 72 caracteres.' }, { status: 400 })
  const db = await supabaseServer()
  const { data: { user }, error: authError } = await db.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Convite expirado ou sessão inválida. Solicite um novo acesso.' }, { status: 401 })
  const { error } = await db.auth.updateUser({ password: body.password })
  if (error) return NextResponse.json({ error: 'Não foi possível definir a senha. Verifique os requisitos de senha e tente novamente.' }, { status: 400 })
  return NextResponse.json({ ok: true })
}
