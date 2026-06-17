# Link2Pay — Roadmap SaaS multi-lojista

Decisões: **Supabase Auth** · **token MP colado por lojista (criptografado)** · **freemium** (grátis agora, plano mensal pronto pra ativar depois).

## Modelo de dados (multi-tenant)

**`stores`**
- `id` uuid pk, `owner_id` uuid → `auth.users`
- `name`, `slug`, `whatsapp`, `notify_email`
- `mp_access_token_enc` (token MP criptografado AES-256-GCM)
- `plan` text default `'free'` (`free` | `pro`)
- `created_at`

**`products`** (catálogo reutilizável)
- `id` uuid pk, `store_id` → `stores`
- `name`, `price` numeric, `active` bool, `created_at`

**`orders`** (existente + ajuste)
- adicionar `store_id` → `stores`
- adicionar `customer_email` (pra recibo)

**RLS:** cada lojista só acessa o que é dele
- `stores`: `owner_id = auth.uid()`
- `products` / `orders`: `store_id in (select id from stores where owner_id = auth.uid())`
- rotas server-side seguem usando service_role (webhook etc.)

## Mudanças de auth
- Adotar Supabase Auth (email/senha) no lugar do admin fixo no `.env`.
- Refatorar `lib/auth.ts`, `middleware.ts` e a tela de login.
- `getSession()` passa a ler a sessão do Supabase; rotas resolvem o `store_id` do usuário.

## Mercado Pago por lojista
- `create-link`: usa o `mp_access_token` da loja (descriptografado), não mais o `.env`.
- `webhook`: pedido → loja → usa o token daquela loja pra validar o pagamento.
- Token criptografado em repouso com `ENCRYPTION_KEY` (env, AES-256-GCM).

## Freemium
- `stores.plan` controla limites (ex.: nº de links/mês no `free`).
- Estrutura de plano mensal pronta; cobrança real fica pra fase futura.

---

## Fases

**Fase 1 — Fundação multi-tenant** (núcleo)
Supabase Auth · tabelas `stores`/RLS · cadastro + onboarding (criar loja, colar token MP) · `orders.store_id` · `create-link`/`webhook` usando o token da loja.

**Fase 2 — Catálogo de produtos**
CRUD de `products` e seleção no `new-order` (fim de redigitar item).

**Fase 3 — QR Code + recibo pro cliente**
QR do link de pagamento · captura de email/whatsapp do cliente · confirmação automática pro comprador.

**Fase 4 — Lembrete + freemium + dashboard**
Tarefa agendada lembrando links não pagos antes de expirar · limites do plano free · painel de vendas (total dia/mês, ticket médio, métodos).

**Fase 5 — Futuro**
OAuth + split do Mercado Pago · planos pagos de verdade · vitrine pública por loja.
