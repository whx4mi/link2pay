---
name: link2pay-assistant
description: Contexto completo do projeto Link2Pay — SaaS multi-lojista para o pequeno comércio brasileiro (Next.js + Supabase + Mercado Pago), com cardápio/catálogo digital, vitrine pública, links de pagamento, núcleo de delivery (status do pedido) e console de admin da plataforma. Modelo de assinatura R$ 29,90/mês com 60 dias de teste. Use sempre que André falar do Link2Pay, gerador de link de pagamento, vitrine de loja, cardápio digital, painel de entregas/despacho, assinatura/cobrança da plataforma, console/admin de lojistas, métricas (MRR/churn), ou pedir para criar/corrigir/evoluir qualquer parte do projeto.
---

# Link2Pay — contexto do projeto

## Visão
SaaS multi-lojista para o pequeno comércio (lanchonete, restaurante, delivery, conveniência/distribuidora, brechó, salão, artesão, loja de roupas, etc.). O lojista monta um **cardápio/catálogo digital**, ganha uma **vitrine pública** e gera **links de pagamento** (Pix/crédito/débito) para enviar no WhatsApp ou cobrar por QR no balcão. O dinheiro das vendas cai **direto na conta do lojista** (token MP por loja). **Sem taxa por venda.** Monetização: **assinatura de R$ 29,90/mês com 60 dias de teste grátis** (cobrada na conta MP da plataforma).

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
    auth/ (login, logout, signup)   store/ (loja, slug, trial, is_admin/admin_role)
    products/ + [id] (+ upload)   categories/ + [id]
    create-link/ (manual, bloqueia sem acesso)   webhook/ (venda, por loja)   orders/ + [id]/delivery (avançar status)
    public/store/[slug]/  public/order/[id]/ + confirm ("recebi")  public/checkout/ (carrinho + valor aberto + pgto na entrega)  (force-dynamic)
    billing/ subscribe · pay-once · webhook   (mensalidade na conta da plataforma; webhook emite subscription_events)
    admin/ metrics · stores + [id] + [id]/ver · admins · export   (console do operador)
    cron/ (expira pedidos + lembretes + emitExpiredIfNew)
  dashboard/ (+ entregas/ = painel de despacho)   orders/+[id]   new-order/   products/   settings/   onboarding/   assinatura/   login/   signup/
  loja/[slug]/ (vitrine + carrinho + checkout)   p/[id]/ (pedido público: rastreio/timeline + "recebi")
  admin/ (visão geral) · admin/lojistas/[id] (ficha) · admin/lojistas/[id]/ver (ver como lojista) · admin/equipe
  documentacao/ (pública)
  components/QrCode.tsx  components/SiteChrome.tsx (rodapé Techvel + botão WhatsApp suporte)
lib/
  supabase/ (server, admin, client)
  auth.ts  store.ts (isStorePro/hasAccess/trialEndISO/MONTHLY_PRICE_BRL/TRIAL_DAYS/SEGMENTS)
  checkout.ts (createStoreOrder — helper compartilhado; grava pay_method/change_for; pula MP se pague-na-entrega)
  billing.ts (preapproval + checkout + extendAccess + verifyWebhookSignature)
  orderEvents.ts (máquina de estados de entrega: chainFor/nextStatus/isTerminal/STATUS_LABEL/setDeliveryStatus/logOrderEvent)
  hours.ts (horário de funcionamento: isOpenNow/nextOpenLabel/hasHours/DIAS — fuso America/Sao_Paulo, trata faixa cruzando meia-noite)
  admin.ts (getAdminUser/hasRole; AdminRole owner|ops|suporte)  adminAudit.ts (logAdmin)  subscription.ts (logSubEvent/emitExpiredIfNew)
  storage.ts  crypto.ts  email.ts (sendNewOrderEmail + remetente via EMAIL_FROM)
types/index.ts   middleware.ts (protege rotas · bloqueia acesso expirado → /assinatura · gate de /admin)
scripts/migrations/ (008-admin-console · 009-subscription-events · 010-delivery-core · 011-business-hours)  [migrações antigas aplicadas via MCP]
e2e/  (suíte Playwright + TESTE-MANUAL.md — fora do git via .gitignore)
docs/ (GUIA-LOJISTA.md, RESEND-SETUP.md, ADMIN-CONSOLE.md, FASE-7-DELIVERY.md, PLANO-DE-TESTES.md, este SKILL)   marketing/ (gitignored)
```

## Modelo de dados (Supabase, schema public, RLS ativo)
- **stores**: id, owner_id→auth.users, name, slug(unique), whatsapp, notify_email, `mp_access_token_enc`, `plan` ('free'|'pro'), `pro_until` (acesso/trial; expira quando passa), `suspended`, `mp_subscription_id`, created_at. **Fase 6:** `segment` (check inclui **'food','moda','servicos','conveniencia','outros'** — 'conveniencia' entrou na migração 010; default 'outros'), `logo_url`, `cover_url`, `accent_color` (hex), `selfservice_enabled`, `pay_on_delivery_enabled`, `open_amount_enabled`, `open_amount_label`. **Fase 7.2:** `business_hours` (jsonb, migração 011) — `{seg..dom: [{open,close}]}`, array vazio/ausente = fechado no dia.
- **categories**: id, store_id→stores, name, sort_order, created_at. RLS por dono.
- **products**: id, store_id, name, price, active, `description`, `image_url`, `category_id`→categories (on delete set null), `sort_order`, `sold_out`, created_at.
- **orders**: id (text uuid), store_id, customer_name/contact/email, items(jsonb), discount, total, payment_methods(text[]), expires_hours, mp_preference_id, payment_link, `status` ('pending'|'paid'|'expired'|'cancelled'), whatsapp_message, created_at, paid_at, reminded_at. **Fase 6:** `fulfillment` ('delivery'|'pickup'|null), `address`, `notes`, `pay_on_delivery`, `source` ('manual'|'selfservice'|'open_amount'). **Fase 7.1:** `delivery_status` (NOT NULL default 'recebido', check: recebido·confirmado·em_separacao·saiu_entrega·entregue·pronto_retirada·retirado·cancelado — 8 valores, **sem 'devolvido'**), `delivered_at`, `delivered_by` ('cliente'|'lojista'), `pay_method` ('pix'|'cartao'|'dinheiro'), `change_for` (troco, só dinheiro).
- **order_events** (Fase 7.1): id, `order_id`→orders (**text**, on delete cascade), `status` (texto livre), `by` ('cliente'|'lojista'|'sistema'), note, created_at. RLS: SELECT só pra dona da loja; escrita via service_role (rotas de despacho/confirm).
- **platform_admins** (Fase 8): user_id→auth.users (PK), `role` ('owner'|'ops'|'suporte', default 'ops'), `active`, created_at. RLS: 1 policy de self-read (`auth.uid()=user_id`, usada pelo middleware); escrita só via service_role.
- **store_notes** (Fase 8): id, store_id, admin_id, note, created_at. RLS ligado, **sem policy** (só service_role).
- **admin_audit_log** (Fase 8): id, admin_id, `admin_email`, `action`, target_store, meta(jsonb), created_at (+índices). Grava toda ação sensível. Só service_role.
- **subscription_events** (Fase 8.3): id, store_id, `type` (check com 10 valores: trial_started·subscribed·renewed·payment_avulso·expired·cancelled·access_granted·access_revoked·suspended·unsuspended), `amount`, meta, created_at (+índices). **Fonte de verdade de MRR/churn/conversão.** Só service_role.
- RLS: lojista só acessa o que é dele. Webhook/cron/admin/vitrine/billing/rotas públicas usam service_role (admin client). Storage `product-images`: leitura pública; escrita só na pasta `{store_id}/`.

## Auth & papéis
- **Supabase Auth** (email/senha) via `/api/auth*`. Middleware protege rotas, redireciona sem-loja → `/onboarding` e **acesso expirado → `/assinatura`** (o gate de acesso **pula** rotas `/admin`).
- **Admin da plataforma (Fase 8):** fonte de verdade é a tabela **`platform_admins`** com papéis `owner`/`ops`/`suporte`. `ADMIN_EMAILS` ficou só como **bootstrap** do 1º admin (se o e-mail bate e não há linha ativa, `getAdminUser` concede `owner`). `getAdminUser()`/`hasRole()` em `lib/admin.ts`. Gate em 2 camadas: middleware trava `/admin/*` (admin ativo sim/não — **não** checa papel) + cada `/api/admin/*` revalida papel. `/api/store` retorna `is_admin`/`admin_role` (derivados de `getAdminUser`, **não** de coluna em stores). Admin atual: andrescherer0@gmail.com.

## Modelo de acesso / assinatura
- Toda loja nova entra com **trial de 60 dias** (`plan='pro'`, `pro_until = hoje+60`; emite `subscription_events` trial_started). Acesso ativo = não suspensa e `pro_until` no futuro (`isStorePro`/`hasAccess`). **Com acesso ativo, tudo é liberado.**
- Expirado → bloqueado; só `/assinatura` fica acessível; vitrine cai pra lista simples (esconde foto/descrição/categoria, sem apagar nada).
- **Cobrança (Fase 2):** na conta MP **da plataforma** (`PLATFORM_MP_ACCESS_TOKEN`), via `lib/billing.ts`: assinatura recorrente (`/api/billing/subscribe` → preapproval, Pix Automático/cartão) ou avulso (`/api/billing/pay-once` → Checkout Pro). `/api/billing/webhook` confirma, dá `extendAccess` (+31d) e emite `subscription_events` (subscribed/renewed/payment_avulso). Webhook de assinatura é configurado pelo `notification_url` na criação (o painel do MP não oferece config de webhook para Assinaturas).

## Núcleo de delivery (Fase 7.1)
Separa **pagamento** (`status`) de **entrega** (`delivery_status`). Duas cadeias: entrega = `recebido→confirmado→em_separacao→saiu_entrega→entregue`; retirada = `recebido→pronto_retirada→retirado` (+`cancelado` fora da cadeia).
- **`lib/orderEvents.ts`**: `setDeliveryStatus(order, status, by)` avança o status, carimba `delivered_at/by` no terminal e — se `pay_on_delivery && status==='pending'` — **fecha o pagamento** (`status='paid'`, grava evento `pago_na_entrega`). `logOrderEvent` é best-effort (engole erro).
- **Painel de despacho** `/dashboard/entregas`: lista pedidos **que têm `fulfillment`**, separa ativas × concluídas, avança um passo (`POST /api/orders/[id]/delivery {action:'advance'}`) ou cancela (`{status:'cancelado'}`), mostra forma de pgto/troco/endereço/obs.
- **Rastreio público** `/p/[id]`: timeline (checkmarks pela posição do status) + botão **"Recebi meu pedido ✓"** (`POST /api/public/order/[id]/confirm`, só em `saiu_entrega`/`pronto_retirada`).
- **Checkout**: forma de pagamento na entrega (Pix/cartão/dinheiro) + troco (só dinheiro), na vitrine e em `/api/public/checkout`. Pague-na-entrega pula o MP (sem link).

## Conveniência/Delivery avançado (Fase 7.2)
- **Horário de funcionamento** (`stores.business_hours`, `lib/hours.ts`): editor por dia com faixas em `/settings` (dia sem faixa = fechado). `isOpenNow` calcula pela hora de São Paulo e trata faixa que cruza a meia-noite. Vitrine mostra selo **🟢 Aberto / 🔴 Fechado (abre {quando})**; `/api/public/store/[slug]` retorna `is_open`/`next_open`; **checkout bloqueado fora do horário** na UI e no servidor (`/api/public/checkout` recusa com 403).
- **Recompra em 1 toque**: a vitrine guarda o último pedido do dispositivo em `localStorage` (`l2p_last_{slug}`) e mostra "🔄 Pedir de novo" que repõe o carrinho (só itens que ainda existem).
- **Aviso ao cliente por WhatsApp**: no despacho, botão "📱 Avisar cliente" abre `wa.me` com mensagem por status + link de rastreio `/p/[id]` (envio manual — não é WhatsApp API).

## Console Admin (Fase 8 — painel do operador da plataforma)
- `/admin` — **visão geral** num scroll: MRR-herói, blocos de **negócio** (assinantes/trials/sem-acesso/conversão) e **saúde do produto** (GMV/ticket/ativas/inativas), mini-gráfico 6 meses (CSS, não Chart.js), **trials vencendo (14d)**, top lojistas, e a **lista de lojistas com ações inline** (+30/90/365d, definir validade, cancelar, suspender/reativar → `POST /api/admin/stores`, requer `ops`+).
- `/admin/lojistas/[id]` — **ficha**: dados (Token MP: configurado/ausente, nunca o valor), **notas internas**, **timeline da assinatura** (`subscription_events`), histórico administrativo (`admin_audit_log`), pedidos. Botão **"Ver como lojista"**. (As ações de plano ficam na lista, não aqui.)
- `/admin/lojistas/[id]/ver` — **espelho somente leitura** (vitrine/catálogo/pedidos via service_role), auditado (`impersonate_view`). Sem cookie/troca de sessão.
- `/admin/equipe` — gestão de admins (add/remover, owner-only) via `/api/admin/admins`.
- `GET /api/admin/metrics` — agrega negócio/produto/assinatura/operacional (MRR, churn por evento, conversão trial→pago, GMV, semToken, etc.). `GET /api/admin/export` — CSV de lojistas/pedidos/mensalidades (`;`, BOM, decimal pt-BR).

## Fluxos principais
1. signup → onboarding (cria loja + segmento + token MP, inicia trial 60d, emite trial_started) → dashboard.
2. Cardápio: categorias + produtos ricos em `/products` (textos adaptam ao segmento).
3. Novo pedido manual → `create-link` (bloqueia sem acesso) → `createStoreOrder` (token da loja, desconto proporcional, preferência MP).
4. **Self-service:** cliente monta carrinho na vitrine → `/api/public/checkout` (valida acesso/sanidade, captura entrega/retirada+endereço+obs+forma de pgto+troco) → `createStoreOrder` → paga online (Pix/cartão) ou na entrega. Dispara `sendNewOrderEmail`.
5. Cliente paga online → `webhook` (`?store=ID`) → marca pago → emails.
6. **Delivery:** lojista avança o pedido no `/dashboard/entregas`; cliente acompanha e confirma em `/p/[id]`; ao entregar, pague-na-entrega vira `paid`.
7. Vitrine `/loja/[slug]` (identidade logo/capa/cor; agrupada por categoria; busca; carrinho/checkout; valor aberto; slug editável em /settings).
8. Console: admin opera lojistas/planos/métricas em `/admin`; toda ação sensível é auditada.
9. `/assinatura`: status + assinar/pagar; `/api/cron`: expira pedidos + lembretes + `emitExpiredIfNew`.
10. Global: `SiteChrome` = rodapé "Techvel Consulting" + botão flutuante de suporte WhatsApp (some em `/loja` e `/p`) + "Reportar um erro".

## Variáveis de ambiente (Vercel)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ENCRYPTION_KEY` (32B base64), `NEXT_PUBLIC_URL`, `ADMIN_EMAILS` (**agora só bootstrap** do 1º admin), `CRON_SECRET`, **`PLATFORM_MP_ACCESS_TOKEN`**, `MP_WEBHOOK_SECRET` (opcional), `RESEND_API_KEY` (opcional), **`EMAIL_FROM`** (precisa casar com domínio verificado no Resend — sem isso usa `onboarding@resend.dev`, modo teste). Ver `docs/RESEND-SETUP.md`.

## Estado atual (no ar / em código)
- Fases 1–5 originais (multi-lojista, catálogo, QR/recibo/página pública, cron/config/dashboard, vitrine).
- Cardápio Fase A (categorias, foto, descrição, esgotado, vitrine + busca); slug editável; aviso ao cliente (wa.me/email).
- Assinatura: trial 60d + bloqueio + `/assinatura`; **Fase 2 billing** — **validado/OK** (André).
- **Fase 6:** segmento, identidade da vitrine, carrinho self-service + checkout, valor aberto, pague-na-entrega, `lib/checkout.ts`, notificação de novo pedido.
- **Fase 7.1 (entregue):** `delivery_status` + `order_events`, painel de despacho `/dashboard/entregas`, timeline + "recebi" em `/p`, forma de pagamento + troco no checkout, segmento `conveniencia` no banco. Migração `010`.
- **Fase 7.2 (entregue):** horário de funcionamento por dia/faixas (`business_hours` + `lib/hours.ts`), selo aberto/fechado + bloqueio de checkout, recompra em 1 toque (localStorage), aviso ao cliente por WhatsApp no despacho. Migração `011`.
- **Fase 8 (entregue):** Console Admin — `platform_admins`+papéis+auditoria (8.1), ficha + métricas (8.2), `subscription_events` p/ MRR/churn/conversão + timeline (8.3), export CSV, gestão de equipe, "ver como lojista" auditado. Migrações `008`/`009`.
- **Documentação pública** `/documentacao`; rodapé/suporte global; botão Admin no dashboard p/ contas admin.

## Próximos passos (ver `ROADMAP.md`)
- **Fase 7.2 pós-entrega:** incluir `conveniencia` em `lib/store.ts` `SEGMENTS` (onboarding/settings ainda não listam o segmento novo, embora o banco aceite); notificação **ativa/push** por status (hoje é wa.me manual).
- **Fase 7.3:** `drivers`/`driver_id`, toggle `uses_drivers`, ponte EntregaRápida (`ext_delivery_ref` + `/api/delivery/webhook`), frete (`delivery_fee`/`delivery_zones` — adiados).
- **Billing:** cancelamento/gestão da assinatura; `MP_WEBHOOK_SECRET`; lembretes D-7/D-1; sincronizar ciclo real do MP.
- **Console admin:** gate de papel no middleware; ações de plano na ficha; ARPU/LTV + render de `adocao`/`bySource`; relatório mensal.
- **Fase 9 (verticais):** moda (tamanho/cor+estoque); serviços (agendamento). **Fase 10:** cupons, relatórios do lojista, equipe por loja, WhatsApp oficial, PWA.
- Configurar Resend em produção; atualizar E2E (assinatura + checkout público + ciclo de delivery + console).

## Notas de desenvolvimento / pitfalls
- **MP venda:** não pagar com a mesma conta dona do token. **MP billing:** token da plataforma é separado; webhook de assinatura vem pelo `notification_url`, não pelo painel.
- **MP preferência:** cada item precisa de `id` (string) — já tratado em `lib/checkout.ts`.
- **Segmento `conveniencia`:** o banco aceita (check da migração 010), mas `lib/store.ts` `SEGMENTS` e o `/api/store` POST ainda validam só food/moda/servicos/outros — atualizar antes de expor no onboarding/settings.
- **E-mails:** sem `RESEND_API_KEY`/domínio verificado, o envio falha silencioso. `EMAIL_FROM` tem que casar com domínio verificado.
- **Delivery:** o painel de despacho **só mostra pedidos com `fulfillment`** (valor aberto/manual sem fulfillment não aparecem). O ramo `{status:X}` de `/api/orders/[id]/delivery` aceita qualquer dos 8 status sem validar transição (a UI só usa pra 'cancelado'). Confirmação do cliente encerra apenas a entrega; pagamento na entrega só vira `paid` por ação autenticada do lojista. `order_events.by` usa **'lojista'** (não 'operador'); não existe 'devolvido'.
- **Divergências código × spec:** `docs/FASE-7-DELIVERY.md` e `docs/ADMIN-CONSOLE.md` descrevem o **plano completo**; o que entrou é o núcleo (7.1) e o console (8.1–8.3). NÃO existem: `drivers`, frete (`delivery_fee`/`delivery_zones`), ponte EntregaRápida, `/admin/login`, layout de console separado, impersonação por cookie, Chart.js. `business_hours` passou a existir na 7.2. `subscription_events` foi um acréscimo além da spec do console.
- **Admin:** nunca retornar o token MP descriptografado (só `has_mp_token`). Seed do 1º admin é manual (INSERT comentado na migração 008) — usar `ADMIN_EMAILS` somente como bootstrap quando não existe linha persistida. Linha inativa ou erro de consulta falham fechado. Middleware lê `platform_admins` via anon (policy self-read); `getAdminUser` lê via service_role.
- **Rotas públicas** (`/loja`, `/p`, `/api/public/*`, `/documentacao`) precisam de `export const dynamic = 'force-dynamic'` e estão fora do matcher do middleware; a autorização do `/p`/confirm é o próprio uuid (mutação sem auth — intencional).
- `NEXT_PUBLIC_*` são embutidas no build → toda mudança exige novo deploy.
- Plano free do Vercel não tem Cron Jobs → chamar `/api/cron` por agendador externo 1x/dia com `Authorization: Bearer CRON_SECRET`; segredo em query string não é aceito.
- **Fontes duplicadas:** labels/cadeias de status estão redeclaradas inline no despacho e nas páginas em vez de importar de `lib/orderEvents.ts` — risco de drift.
- Ao validar build, rode `next build` numa cópia isolada; tipar variáveis explicitamente.
