# Admin Console — Painel de Operador da Plataforma

Spec do console separado para André (+ colega) gerenciarem o Link2Pay e seus clientes (lojistas). Substitui o `/admin` atual (página única pendurada na navbar do lojista).

---

## Decisões travadas

1. **Identidade admin** → tabela `platform_admins` com **papéis** (`owner` / `ops` / `suporte`). Sai do `ADMIN_EMAILS`.
2. **Impersonação** ("ver como lojista") → **sim, com auditoria** de toda sessão.
3. **Métricas** → **os dois blocos** desde o 1º corte: negócio (MRR/trial/churn) + saúde do produto (GMV/uso).

---

## Princípio: sua receita ≠ GMV dos lojistas

- **Receita da plataforma** = mensalidades R$ 29,90 (o caixa do Link2Pay). Métrica-herói = **MRR**.
- **GMV processado** = soma das vendas pagas dos lojistas (`orders` com `status='paid'`). Não é sua receita; mede valor entregue / saúde do produto.

O `/admin` atual destaca o GMV como número principal — no console, MRR vira o herói e GMV é saúde.

---

## Arquitetura

Console próprio, sem o chrome do lojista:

- **Rotas** `/admin/*` com **layout próprio** (sidebar de console; sem navbar/"Minha loja").
- **`/admin/login`** dedicado — valida sessão + presença em `platform_admins`.
- **Seções (sidebar):**
  - `Visão geral` — KPIs + gráficos.
  - `Lojistas` — lista + ficha (drill-down).
  - `Assinaturas & Receita` — MRR, trials, churn.
  - `Pedidos / GMV` — volume global, ticket, top lojistas.
  - `Financeiro` — pagamentos de mensalidade recebidos.
  - `Auditoria` — log de ações admin.

---

## Papéis (`platform_admins.role`)

- **owner** — tudo, incluindo gerir outros admins e impersonar.
- **ops** — gerir lojistas (estender/suspender/cancelar), ver métricas, impersonar.
- **suporte** — leitura + notas internas + impersonar em modo leitura; sem ações destrutivas.

Gate em 2 camadas (igual hoje): middleware bloqueia `/admin/*` para não-admin + cada API `/api/admin/*` revalida papel. Nunca expor token MP descriptografado.

---

## Migração Supabase (SQL)

```sql
-- 1. Admins da plataforma (substitui ADMIN_EMAILS)
create table if not exists platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       text not null default 'ops' check (role in ('owner','ops','suporte')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
-- seed inicial (rodar 1x com o uid da conta do André):
-- insert into platform_admins (user_id, role) values ('<uid-andre>', 'owner');

-- 2. Notas internas por lojista
create table if not exists store_notes (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references stores(id) on delete cascade,
  admin_id   uuid not null references auth.users(id),
  note       text not null,
  created_at timestamptz not null default now()
);

-- 3. Log de auditoria (quem fez o quê)
create table if not exists admin_audit_log (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid not null references auth.users(id),
  action      text not null,           -- 'grant' | 'suspend' | 'impersonate_start' | ...
  target_store uuid references stores(id) on delete set null,
  meta        jsonb,
  created_at  timestamptz not null default now()
);

-- RLS: as 3 tabelas só acessíveis via service_role (rotas /api/admin). Sem policy pública.
```

`getAdminUser()` (lib/admin.ts) passa a consultar `platform_admins` (com `active=true`) e retornar o `role`, em vez de comparar contra `ADMIN_EMAILS`. Manter `ADMIN_EMAILS` só como fallback de bootstrap (opcional).

---

## Gestão de clientes — ficha do lojista

Nova rota `/admin/lojistas/[id]` (drill-down):

- Dados: nome, e-mail, segmento, slug/vitrine, WhatsApp, criado em.
- **Token MP configurado?** sim/não (nunca mostrar o valor).
- Acesso: plano, `pro_until`, suspenso, `mp_subscription_id`.
- Histórico de pedidos (volume, pagos, GMV) e de pagamentos de mensalidade.
- Timeline de eventos (cadastro → trial → assinou → suspenso).
- **Notas internas** (`store_notes`).
- Ações (conforme papel): +30/90/365d, definir validade, cancelar plano, suspender/reativar, **impersonar**.

Reaproveitar a lógica do `POST /api/admin/stores` atual (grant/revoke/suspend/set_until) — só mover pra dentro do console + registrar em `admin_audit_log`.

---

## Impersonação ("ver como lojista") — com auditoria

Suporte poder abrir o painel do lojista pra depurar. Regras de segurança:

- Só `owner`/`ops` (ação) ou `suporte` (leitura). Grava `impersonate_start` em `admin_audit_log` com o alvo.
- Sessão de impersonação **marcada e visível** — banner fixo "Você está vendo como {loja} — sair" no topo. Nunca silenciosa.
- Implementação sugerida: cookie de impersonação assinado (`imp_store_id` + `admin_id`) que o `getStore()`/contexto lê; expira em X min; botão "sair" limpa. Não trocar a sessão Supabase real do admin.
- Modo `suporte` = read-only: bloquear mutações enquanto impersona.
- Nunca permitir impersonar pra pagar/gerar link em nome do lojista sem deixar claro.

---

## Métricas & relatórios (os dois blocos)

### Bloco A — Seu negócio (caixa)
- **MRR** = nº assinantes ativos × 29,90 (assinantes = `mp_subscription_id` ativo / acesso pago não-trial).
- **Ativos / em trial / expirados / suspensos** (contagem).
- **Conversão trial → pago** = % dos que assinaram até o fim do trial (crítico com 60 dias).
- **Churn** no período = cancelamentos + expirações não renovadas.
- **Trials vencendo em 7/14 dias** → lista acionável de cobrança.
- Novos cadastros por dia/semana/mês; ARPU; LTV estimado.

### Bloco B — Saúde do produto
- **GMV** total, pedidos/dia global, **ticket médio**.
- **Lojas ativas vs inativas** (sem pedido há 7/30d = risco de churn).
- **Top lojistas** por volume; distribuição por **segmento**; adoção de features (self-service, valor aberto, pague-na-entrega).

### Operacional
- Lojistas **sem token MP** (não vendem — alvo de suporte).
- Lojas suspensas; webhooks de pagamento falhando.

### Relatórios
- Export **CSV** por período (lojistas, pedidos, mensalidades).
- Relatório mensal: MRR, novos, churn, GMV.
- Gráficos de evolução (Chart.js) na Visão geral.

> API sugerida: `GET /api/admin/metrics?range=30d` devolve tudo agregado num JSON, calculado no server via `supabaseAdmin` (sem expor dados sensíveis).

---

## Faseamento

**8.1 — Fundação & separação**
- `platform_admins` + `getAdminUser()` por tabela/papel; seed do owner.
- Layout de console + `/admin/login` + middleware por papel.
- Migrar a gestão atual (lista + ações) pra dentro, com `admin_audit_log`.

**8.2 — Ficha & métricas**
- `/admin/lojistas/[id]` (drill-down + notas).
- `GET /api/admin/metrics` + Visão geral com os dois blocos + gráficos.

**8.3 — Impersonação & relatórios**
- Impersonação auditada com banner + read-only pra suporte.
- Export CSV + relatório mensal.

---

## Pitfalls / cuidados

- **Nunca** retornar o token MP descriptografado em nenhuma API admin.
- Toda ação sensível grava em `admin_audit_log` (protege os dois operadores).
- Impersonação sempre visível (banner) e com expiração; `suporte` = read-only.
- `platform_admins`/`store_notes`/`admin_audit_log` só via service_role — sem policy pública.
- MRR/assinantes: definir a fonte da verdade (assinatura MP ativa vs `pro_until` no futuro) — trial não conta como MRR.
- Middleware: `/admin/*` fora do fluxo do lojista; garantir que expirado-lojista não vaze pro console e vice-versa.
- Bootstrap: manter um caminho pra criar o 1º admin (seed SQL) antes da UI de gestão de admins existir.
