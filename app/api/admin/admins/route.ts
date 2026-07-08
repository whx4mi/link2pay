import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, hasRole, type AdminRole } from '@/lib/admin'
import { logAdmin } from '@/lib/adminAudit'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const ROLES: AdminRole[] = ['owner', 'ops', 'suporte']

// Lista os admins da plataforma (qualquer admin pode ver).
export async function GET() {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })

  const db = supabaseAdmin()
  const { data: rows } = await db
    .from('platform_admins')
    .select('user_id, role, active, created_at')
    .order('created_at', { ascending: true })

  const emails = new Map<string, string>()
  const { data: users } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
  for (const u of users?.users ?? []) if (u.email) emails.set(u.id, u.email)

  const admins = (rows ?? []).map(r => ({
    user_id: r.user_id, role: r.role, active: r.active,
    email: emails.get(r.user_id) || '—', created_at: r.created_at,
  }))
  return NextResponse.json({ admins, me: admin.id })
}

// Adiciona ou atualiza o papel de um admin (por e-mail). Só owner.
export async function POST(req: NextRequest) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })
  if (!hasRole(admin, 'owner')) return NextResponse.json({ error: 'Só um owner pode gerir admins.' }, { status: 403 })

  const { email, role } = await req.json()
  if (!email || !ROLES.includes(role)) return NextResponse.json({ error: 'E-mail e papel válido são obrigatórios.' }, { status: 400 })

  const db = supabaseAdmin()
  const { data: users } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const target = (users?.users ?? []).find(u => u.email?.toLowerCase() === String(email).trim().toLowerCase())
  if (!target) return NextResponse.json({ error: 'Nenhuma conta com esse e-mail. A pessoa precisa se cadastrar primeiro.' }, { status: 404 })

  const { error } = await db.from('platform_admins')
    .upsert({ user_id: target.id, role, active: true }, { onConflict: 'user_id' })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  await logAdmin(admin, 'admin_set', null, { target: target.email, role })
  return NextResponse.json({ ok: true })
}

// Desativa um admin. Só owner. Não permite se autodesativar (evita lockout).
export async function DELETE(req: NextRequest) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Acesso restrito' }, { status: 403 })
  if (!hasRole(admin, 'owner')) return NextResponse.json({ error: 'Só um owner pode gerir admins.' }, { status: 403 })

  const { userId } = await req.json()
  if (!userId) return NextResponse.json({ error: 'userId obrigatório' }, { status: 400 })
  if (userId === admin.id) return NextResponse.json({ error: 'Você não pode remover a si mesmo.' }, { status: 400 })

  const db = supabaseAdmin()
  const { error } = await db.from('platform_admins').update({ active: false }).eq('user_id', userId)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  await logAdmin(admin, 'admin_remove', null, { target: userId })
  return NextResponse.json({ ok: true })
}
