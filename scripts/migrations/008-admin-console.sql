-- Fase 8.1 — Admin Console: fundação
-- Rodar no SQL editor do Supabase (projeto kiljjvheasxinbzlguyd).

-- 1. Admins da plataforma (substitui ADMIN_EMAILS como fonte da verdade)
create table if not exists platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       text not null default 'ops' check (role in ('owner','ops','suporte')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

alter table platform_admins enable row level security;

-- Um usuário pode ler APENAS a própria linha (para o middleware saber se é admin).
-- Escrita é só via service_role (rotas /api/admin) — nenhuma policy de insert/update pública.
drop policy if exists "admin reads own row" on platform_admins;
create policy "admin reads own row" on platform_admins
  for select using (auth.uid() = user_id);

-- 2. Notas internas por lojista (visível só no console)
create table if not exists store_notes (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references stores(id) on delete cascade,
  admin_id   uuid not null references auth.users(id),
  note       text not null,
  created_at timestamptz not null default now()
);
alter table store_notes enable row level security; -- sem policy: só service_role acessa

-- 3. Log de auditoria (quem fez o quê)
create table if not exists admin_audit_log (
  id           uuid primary key default gen_random_uuid(),
  admin_id     uuid not null references auth.users(id),
  admin_email  text,
  action       text not null,             -- 'grant' | 'revoke' | 'suspend' | 'unsuspend' | 'set_until' | 'impersonate_start' | ...
  target_store uuid references stores(id) on delete set null,
  meta         jsonb,
  created_at   timestamptz not null default now()
);
alter table admin_audit_log enable row level security; -- sem policy: só service_role acessa

create index if not exists admin_audit_log_created_idx on admin_audit_log (created_at desc);
create index if not exists admin_audit_log_store_idx on admin_audit_log (target_store);

-- 4. SEED do primeiro admin (owner). Rodar UMA vez com o uid da conta do André.
--    Descubra o uid: select id, email from auth.users where email = 'andrescherer0@gmail.com';
-- insert into platform_admins (user_id, role)
--   values ('<uid-andre>', 'owner')
--   on conflict (user_id) do update set role = 'owner', active = true;
