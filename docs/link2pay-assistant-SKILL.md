---
name: link2pay-assistant
description: Contexto completo do projeto Link2Pay — SaaS multi-lojista para o pequeno comércio brasileiro (Next.js + Supabase + Mercado Pago), com cardápio/catálogo digital, vitrine pública, links de pagamento e modelo de assinatura (R$ 29,90/mês com 60 dias de teste). Use sempre que André falar do Link2Pay, gerador de link de pagamento, vitrine de loja, cardápio digital, assinatura/cobrança da plataforma, painel admin de lojistas, ou pedir para criar/corrigir/evoluir qualquer parte deste projeto.
---

# Link2Pay — contexto do projeto

## Visão
SaaS multi-lojista para o pequeno comércio (lanchonete, restaurante, delivery, brechó, salão, artesão, loja de roupas, etc.). O lojista monta um **cardápio/catálogo digital**, ganha uma **vitrine pública** e gera **links de pagamento** (Pix/crédito/débito) para enviar no WhatsApp ou cobrar por QR no balcão. O dinheiro das vendas cai **direto na conta do lojista** (token MP por loja). **Sem taxa por venda.** Monetização: **assinatura de R$ 29,90/mês com 60 dias de teste grátis** (cobrada na conta MP da plataforma).

## Stack
- **Next.js 14** (App Router) + TypeScript
- **Supabase** — Postgres + Auth + RLS (projeto ref `kiljjvheasxinbzlguyd`, região sa-east-1)
- **Mercado Pago** — Checkout Pro (vendas das lojas) + Assinaturas/preapproval (mensalidade da plataforma) + webhooks
- **Supabase Storage** — fotos de produto (bucket público `product-images`)
- **Resend** — emails transacionais (opcional)
- **qrcode** — QR Code do pagamento
- Token MP de cada loja criptografado com **AES-256-GCM**
- Deploy: **GitHub (whx4mi/link2pay) → Vercel** (auto-deploy no push em `main`); domínio `link2pay.vercel.app`

## Pasta do projeto
`C:\Users\Whxami\Claude\Projects\link2pay`

## Estrutura
```
app/
  api/
    auth/ (route=login, logout, signup)   store/ (loja, slug, trial, is_admin)
    products/ + [id] (+ upload)   categories/ + [id]
    create-link/ (manual, bloqueia sem acesso)   webhook/ (venda, por loja)   orders/
    public/store/[slug]/  public/order/[id]/  public/checkout/ (carrinho self-service + valor aberto)   (force-dynamic)
    billing/ subscribe · pay-once · webhook   (mensalidade na conta da plataforma)
    admin/stores/   cron/
  dashboard/ orders/+[id] new-order/ products/ settings/ onboarding/ assinatura/ login/ signup/
  loja/[slug]/ (vitrine + carrinho)   p/[id]/ (pedido público)   admin/   documentacao/ (pública)
  components/QrCode.tsx  components/SiteChrome.tsx (rodapé Techvel + botão WhatsApp suporte)
lib/
  supabase/ (server, admin, client)
  auth.ts  store.ts (isStorePro/hasAccess/trialEndISO/MONTHLY_PRICE_BRL/TRIAL_DAYS/SEGMENTS)
  checkout.ts (createStoreOrder — helper compartilhado: gera preferência MP ou pedido "pague na entrega")
  billing.ts (preapproval + checkout + extendAccess + verifyWebhookSignature)
  admin.ts  storage.ts  crypto.ts  email.ts (sendNewOrderEmail + remetente via EMAIL_FROM)
types/index.ts   middleware.ts (protege rotas + bloqueia acesso expirado → /assinatura)
e2e/  (suíte Playwright + TESTE-MANUAL.md — fora do git via .gitignore)
docs/ (GUIA-LOJISTA.md, RESEND-SETUP.md, este SKILL)   marketing/ (banners/assets — gitignored)
```

## Modelo de dados (Supabase, schema public, RLS ativo)
- **stores**: id, owner_id→auth.users, name, slug(unique), whatsapp, notify_email, `mp_access_token_enc`, `plan` ('free'|'pro'), `pro_until` (acesso/trial; expira quando passa), `suspended`, `mp_subscription_id` (id da assinatura MP), created_at. **Fase 6:** `segment` ('food'|'moda'|'servicos'|'outros', default 'outros', com check), `logo_url`, `cover_url`, `accent_color` (hex), `selfservice_enabled` (bool, default true), `pay_on_delivery_enabled` (bool, default true), `open_amount_enabled` (bool, default false), `open_amount_label`.
- **categories**: id, store_id→stores, name, sort_order, created_at. RLS por dono.
- **products**: id, store_id, name, price, active, `description`, `image_url`, `category_id`→categories (on delete set null), `sort_order`, `sold_out`, created_at.
- **orders**: id, store_id, customer_name/contact/email, items(jsonb), discount, total, payment_methods(text[]), expires_hours, mp_preference_id, payment_link, status ('pending'|'paid'|'expired'|'cancelled'), whatsapp_message, created_at, paid_at, reminded_at. **Fase 6:** `fulfillment` ('delivery'|'pickup'|null, com check), `address`, `notes`, `pay_on_delivery` (bool, default false), `source` ('manual'|'selfservice'|'open_amount', default 'manual').
- RLS: lojista só acessa o que é dele. Webhook/cron/admin/vitrine/billing usam service_role (admin client). Storage `product-images`: leitura pública; escrita só na pasta `{store_id}/`.

## Auth & papéis
- **Supabase Auth** (email/senha) via `/api/auth*`. Middleware protege rotas, redireciona sem-loja → `/onboarding` e **acesso expirado → `/assinatura`**.
- **Admin da plataforma**: emails em `ADMIN_EMAILS`. Trava em 2 camadas (middleware + API 403). `/api/store` retorna `is_admin`; o dashboard mostra o link **Admin** só pra admin. Admin atual: andrescherer0@gmail.com.

## Modelo de acesso / assinatura
- Toda loja nova entra com **trial de 60 dias** (`plan='pro'`, `pro_until = hoje+60`). Acesso ativo = não suspensa e `pro_until` no futuro (`isStorePro`/`hasAccess`). **Com acesso ativo, tudo é liberado** (o gating Free/Pro de categorias/fotos foi superado: a condição passou a ser "acesso ativo").
- Expirado → bloqueado; só `/assinatura` fica acessível; vitrine cai pra lista simples (esconde foto/descrição/categoria, sem apagar nada).
- **Cobrança (Fase 2):** na conta MP **da plataforma** (`PLATFORM_MP_ACCESS_TOKEN`), via `lib/billing.ts`: assinatura recorrente (`/api/billing/subscribe` → preapproval, Pix Automático/cartão) ou avulso (`/api/billing/pay-once` → Checkout Pro). `/api/billing/webhook` confirma e dá `extendAccess` (+31d). Webhook de assinatura é configurado pelo `notification_url` na criação (o painel do MP não oferece config de webhook para Assinaturas).

## Fluxos principais
1. signup → onboarding (cria loja + segmento + token MP, inicia trial 60d) → dashboard.
2. Cardápio: categorias + produtos ricos (foto/descrição/esgotado) em `/products` (textos do painel adaptam ao segmento).
3. Novo pedido manual → `create-link` (bloqueia se sem acesso) → usa `createStoreOrder` (lib/checkout.ts) com o token da loja, desconto proporcional, gera preferência.
4. **Self-service (Fase 6):** cliente monta carrinho na vitrine → `/api/public/checkout` (valida acesso, sanidade) → `createStoreOrder` → paga online (Pix/cartão) ou "pagar na entrega/retirada"; coleta entrega/retirada+endereço+obs; pedido cai no painel. Dispara `sendNewOrderEmail` ao lojista.
5. Cliente paga → `webhook` (identifica a loja por `?store=ID`) → marca pago → emails (confirmação ao lojista com dados de entrega + recibo ao cliente).
6. Vitrine `/loja/[slug]` (identidade: logo/capa/cor; agrupada por categoria; busca; carrinho/checkout; botão de valor aberto; slug editável em /settings).
7. Pedido pago → bloco "Avisar cliente" (wa.me/email com presets de status).
8. `/admin`: gestão de lojistas/planos/suspensão.  `/documentacao`: guia público do lojista.
9. `/assinatura`: status do acesso + assinar/pagar; `/api/cron`: expira pedidos + lembretes.
10. Global: `SiteChrome` (layout) = rodapé "Techvel Consulting" + botão flutuante de suporte WhatsApp (some em `/loja` e `/p`) + link "Reportar um erro".

## Variáveis de ambiente (Vercel)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ENCRYPTION_KEY` (32B base64), `NEXT_PUBLIC_URL`, `ADMIN_EMAILS`, `CRON_SECRET`, **`PLATFORM_MP_ACCESS_TOKEN`** (conta MP da plataforma), `MP_WEBHOOK_SECRET` (opcional), `RESEND_API_KEY` (opcional), **`EMAIL_FROM`** (remetente; precisa casar com domínio verificado no Resend — sem isso usa `onboarding@resend.dev`, modo teste). Ver `docs/RESEND-SETUP.md`.

## Estado atual (no ar / em código)
- Fases 1–5 originais (multi-lojista, catálogo, QR/recibo/página pública, cron/config/dashboard, vitrine).
- Cardápio Fase A (categorias, foto, descrição, esgotado, vitrine reorganizada + busca).
- Slug editável; aviso ao cliente (wa.me/email) no pedido pago.
- Modelo de assinatura: trial 60d + bloqueio + `/assinatura`; **Fase 2 billing** (assinatura/avulso/webhook) — **validado/OK** (André confirmou).
- **Fase 6 (entregue, no ar):** seletor de segmento (onboarding+settings); identidade da vitrine (logo/capa/cor); carrinho self-service na vitrine com checkout (entrega/retirada+endereço+obs), pagar online ou na entrega; link de valor aberto; `lib/checkout.ts` compartilhado; `/api/public/checkout`; notificação ao lojista de novo pedido (`sendNewOrderEmail`) + dados de entrega nos e-mails; textos de produtos/vitrine adaptados por segmento.
- **Documentação pública** `/documentacao` (guia do lojista, criar conta → MP → produtos).
- **Global:** rodapé "Techvel Consulting" + botão flutuante de suporte WhatsApp (5545998355905; some em /loja e /p) + "Reportar um erro" (WhatsApp). Botão de documentação no /signup.
- Botão Admin no dashboard p/ contas admin.

## Próximos passos (ver `ROADMAP.md`)
- Billing: gestão/cancelamento de assinatura; `MP_WEBHOOK_SECRET`; lembretes D-7/D-1; sincronizar ciclo real do MP.
- Configurar Resend em produção (verificar domínio + `EMAIL_FROM`) — ver `docs/RESEND-SETUP.md`.
- Atualizar a suíte E2E pro modelo de assinatura + cobrir self-service/checkout público (specs Free/Pro obsoletos).
- Fase 7 (food/delivery sob demanda): variações/complementos, taxa de entrega, horário/abrir-fechar, **status do pedido persistido** (recebido→preparo→saiu→entregue, fecha o ciclo do "pague na entrega" que hoje fica `pending`), KDS, EntregaRápida.
- Fase 8 (moda/serviços): variação tamanho/cor + estoque; sinal de agendamento.

## Notas de desenvolvimento / pitfalls
- **MP venda:** não pagar com a mesma conta dona do token (autopagamento trava). **MP billing:** token da plataforma é separado; testar com usuários de teste do MP; webhook de assinatura vem pelo `notification_url`, não pelo painel.
- **MP preferência:** cada item precisa de `id` (string) — sem isso o build quebra (tipo `Items`). Já tratado em `lib/checkout.ts`.
- **E-mails:** sem `RESEND_API_KEY`/domínio verificado, o envio falha silencioso (pedido/pagamento seguem normais). `EMAIL_FROM` tem que casar com domínio verificado no Resend.
- **Pedido "pague na entrega":** entra como `status='pending'` e não gera evento de pagamento (sem webhook); fechar o ciclo é Fase 7.
- Rotas públicas (sem cookies) precisam de `export const dynamic = 'force-dynamic'` senão o Next cacheia (vitrine/checkout já têm).
- `NEXT_PUBLIC_*` são embutidas no build → toda mudança exige novo deploy.
- `/documentacao` e vitrine/`/p` são públicas (fora do matcher do middleware).
- Plano free do Vercel não tem Cron Jobs → rodar `/api/cron?key=CRON_SECRET` por agendador externo 1x/dia.
- Pasta `marketing/` é gitignored (banners/assets locais). E2E e `/data` também.
- Ao validar build, rode `next build` numa cópia isolada; tipar variáveis explicitamente.
