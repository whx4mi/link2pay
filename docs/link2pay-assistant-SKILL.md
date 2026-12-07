---
name: link2pay-assistant
description: Manter e evoluir o projeto Link2Pay, SaaS multi-lojista com Next.js, Supabase e Mercado Pago. Usar ao trabalhar neste repositório, configurar seus ambientes, diagnosticar pagamentos e delivery, ou retomar o contexto do produto. Não aplicar a outros projetos de entregas ou integrações Mercado Pago sem vínculo com Link2Pay.
---

# Link2Pay — contexto do projeto

## Retomada e estado operacional — 7 de dezembro de 2026
- **Git observado nesta atualização:** HEAD e referência local `origin/main` em `94f22f0` (`feat: adiciona navegacao, carrinho e cupons por loja`), após `41ad1f6` (templates/editor). Cadastro assistido e gerenciamento administrativo desta etapa ainda estão sem commit. Não houve consulta à Vercel para confirmar deploy. A alteração preexistente em `.env.example` foi preservada.
- **Vitrines restauradas em produção nesta sessão:** `business_hours` da migração `011` estava ausente (confirmado pelo SQL Editor no ref correto); `delivery_settings` já existia. Foi adicionada somente a coluna de horários e solicitado reload do schema. O slug `loja1` estava em edição, mas o banco ainda guardava `scherer`, pois o save anterior falhou. Foi concluído o salvamento já tentado pelo usuário em `/settings`; `loja1` passou a mostrar os 2 produtos. GETs públicos de `loja1`, `cacaepesca` e `r-k-store` retornaram 200. Nenhum pedido/pagamento real foi criado para teste. Isso não valida as demais migrações ou a recuperação MP.
- **Proteções de compatibilidade:** API pública distingue 404 de 503, não oculta falha de catálogo como lista vazia e tem fallback restrito a colunas opcionais de frete da migração `013`. Pedido legado omite snapshots novos quando a loja ainda não tem o campo de configuração. Configurações mostram o link realmente salvo, separado do slug em edição. Rodapé institucional removido da vitrine. Conferir Git/deploy ao retomar; código local não comprova publicação.
- **White Label implementado e commitado:** `/settings/aparencia` com Express/Menu/Atelier/Studio/Essencial/Original, recomendação por segmento, cores/fontes/arredondamento, lista/grade/compacto, formato e visibilidade de fotos, textos, seções ordenáveis e prévia celular/desktop com até 8 produtos reais (compra desativada). Renderizador compartilhado em `app/components/storefront/`; núcleo de compra preservado. `lib/storefrontTheme.ts` valida JSON v1, opções e contraste. Sem CSS/JS arbitrário. O usuário selecionou Express no estudo visual; isso não publica o modelo nem o aplica a todas as lojas.
- **Migração `014-storefront-themes.sql` com aplicação remota não confirmada:** tabela separada `storefront_settings` com RLS por dono, `draft`, `published`, revisão concorrente. `/api/storefront` autentica por sessão e não aceita escolher outra loja; salvar rascunho não muda o público e publicar é atômico. API pública expõe só `published`, nunca rascunho/token. Sem tabela, vitrine conserva Original e editor informa ativação pendente; erros de permissão/conexão não são ocultados. A migração não foi aplicada pelo agente na entrega anterior; conferir o banco correto antes de ativar, conforme `DEPLOY.md`. Identidade no pedido/e-mails/SEO, domínio e PWA seguem pendentes.
- **Validação do editor na entrega anterior:** 11 testes de aparência + 14 de comércio + 9 de segurança (34 no total) e build passaram. Navegador com Supabase HTTP local simulado verificou publicação e abertura do carrinho nos cinco modelos, rascunho privado/recarregado, prévia sem compra, preservação dos produtos e ausência de overflow em 320/390/1440px. Isso não valida migração/RLS em Postgres real nem MP em produção. Não interpretar a atualização desta documentação como nova execução dos testes.
- O usuário confirmou **3 lojas com `mp_access_token_enc` preenchido** no Supabase correto. Contagem não comprova descriptografia nem validade dos tokens.
- A chave anterior da Vercel era Secret/Sensitive e não pôde ser recuperada. O usuário escolheu **substituir `ENCRYPTION_KEY` e recadastrar os tokens MP**, deixando `ENCRYPTION_KEY_PREVIOUS` vazia/ausente, e informou ter feito a troca. Deploy e configuração remota não foram verificados nesta etapa.
- **Pendente:** recadastrar o Access Token MP nas configurações de cada uma das 3 lojas e validar criação de link/pagamento e webhook. Até o recadastro, os ciphertexts antigos permanecem incompatíveis com a chave nova; pagamentos online e processamento de webhooks de venda podem falhar. Não declarar a recuperação concluída.
- O recadastro é feito pelo lojista em `/settings` → `POST /api/store`, que criptografa o valor fornecido com a chave atual. A loja precisa ter acesso ativo; suspensão/expiração bloqueia esse POST. Tratar recuperação de acesso separadamente, sem alterar planos automaticamente.
- A primeira lista de tabelas enviada pelo usuário era de outro projeto (`deliveries`, `routes`, `route_members`, `geocode_cache`). Confirmar o ref **`kiljjvheasxinbzlguyd`** antes de interpretar consultas ou escolher credenciais. Não criar tabelas Link2Pay no banco de entregas por causa de `relation public.stores does not exist`.
- Revalidar o estado real ao retomar: estas são informações datadas, não uma confirmação contínua de produção.
- **Preferências de trabalho:** o usuário quer os comandos para fazer commit/push por conta própria. A questão do Mercado Pago foi deixada para validação posterior; não retomar rotação ou recadastro de tokens como parte automática das melhorias visuais.

## Cadastro assistido e gerenciamento pelo Admin — 7/dez/2026

- Decisão do usuário: quer oferecer o sistema com serviço de implantação/suporte e cadastrar lojistas pelo Master/Admin; **o cliente recebe convite e define a própria senha**. Cadastro próprio continua disponível. Não cadastrar ou convidar clientes reais sem uma ação explícita do operador; testes usam contas/dados simulados.
- `/admin/lojistas/novo` → `/api/admin/onboarding`: owner/ops cadastra e-mail novo, nome, slug, segmento/contato e serviço contratado. `auth.admin.createUser` cria conta não confirmada, sem senha informada pelo Admin e sem enviar e-mail nessa etapa. RPC `provision_managed_store` cria loja + perfil comercial + trial de 60 dias + auditoria atomicamente. Falha compensa apenas a conta recém-criada; e-mail existente não é reutilizado nem apagado. Nenhum token de sessão do cliente é devolvido ao operador.
- Migração **016-managed-onboarding.sql**, com aplicação remota ainda pendente: tabela privada `store_service_profiles` (pacote, implantação, suporte mensal, notas, status/convite/entrega) e RPC com execução só service_role; a função também exige owner/ops ativo persistido em `platform_admins`. `ADMIN_EMAILS` de bootstrap sozinho não basta. Ver `DEPLOY.md` para instalação, SMTP Supabase Auth e redirect `/definir-senha`.
- Lista/ficha do Admin têm **Gerenciar loja** (`/admin/lojistas/[id]/gerenciar`), com banner e abas Implantação/Dados/Catálogo/Aparência/Cupons/Pedidos. `StoreWorkspace` remapeia fetch/links dos quatro editores reutilizados para `/api/admin/stores/[id]/manage/[...path]`. Alvo explícito por URL, sem cookies/troca de sessão e sem estado global de impersonação; abas diferentes podem atender lojas diferentes. Sessão admin é revalidada a cada API; suporte não edita e mantém o espelho `/ver` somente leitura.
- `lib/storeApiContext.ts` conserva sessão/RLS nos endpoints normais e só usa service_role após autorizar o alvo na rota administrativa. Leituras/alterações de produtos/categorias/pedidos têm filtros explícitos por loja; categoria alheia é rejeitada. Aparência/cupons preservam seus contratos, inclusive revisão. Entrada/alterações administrativas são auditadas; intenção durável antes das mutações, resultado depois. Falha de auditoria impede iniciar uma alteração.
- Gerenciamento permite dados, logo/capa, token MP fornecido para a loja, horários, frete, produtos/categorias/fotos, aparência/cupom e consulta de pedidos. Não expõe cobrança/assinatura nem geração de pagamento/despacho/liquidação nesse workspace. Preparar loja suspensa/expirada não altera plano/acesso público. Não mudar globalmente `getCurrentStore()` para um alvo administrativo.
- `/api/admin/stores/[id]/service`: pacote implantação/implantação + suporte, preços e notas privados. **Registro comercial, sem cobrança automática e fora de MRR/GMV**. Entrega exige produtos, selfservice ligado, meio de pagamento e acesso ativo. Botão explícito envia convite pelo Supabase Auth (recuperação se a conta já estiver confirmada). Falha de SMTP não marca entregue. Se e-mail foi enviado mas persistência da ficha falhou, a UI avisa sem mandar repetir automaticamente.
- `/definir-senha` aceita sessão de convite/recovery por fragmento ou token hash (e code PKCE), remove credenciais da URL e define senha por `/api/auth/password` na própria sessão. Link inválido não oferece formulário. Inicialização é única mesmo em Strict Mode. Login agora direciona administradores a `/admin`, permitindo perfil Master sem loja própria. Nenhuma senha/link/token do cliente é retornado ao Admin.
- Validação local: suíte `npm run test:admin-managed` + comércio/cupons/segurança/aparência; migração exercitada em PostgreSQL local em memória (reaplicação, permissões, transação e admin revogado), e navegador com Next real/Supabase HTTP simulado validou cadastro → catálogo → dados → aparência → cupom → convite → senha → dashboard da loja correta, mantendo o Admin original. Isso não confirma banco remoto, SMTP, recebimento de e-mail ou deploy. Nenhuma conta/e-mail/pagamento de produção foi criado.
- Resultado final desta etapa: **50 testes e build passaram**, incluindo 8 testes novos de cadastro/gerenciamento e preservação do fluxo comum. Navegador sem erros JavaScript e sem overflow em 320/390/1440px; screenshots inspecionados. A migração 016 foi reaplicada com sucesso no PostgreSQL local de teste; RPC negou anon/authenticated e administrador revogado. Não converter esses resultados em confirmação de produção.

## Navegação, carrinho e cupons — implementação local em 7/dez/2026

- `BackNavigation` no layout registra a origem interna por entrada do histórico e fornece seta Voltar nas telas; acesso direto usa destino interno por área. A vitrine usa o mesmo `BackButton` dentro do tema. Overlays de carrinho/valor aberto usam seta para fechar, com foco contido, Escape e restauração do foco. O carrinho mantém o retorno visível ao rolar.
- Configurações têm `SettingsTabs` (Dados da loja, Aparência, Cupons). `/settings/cupons` permite criar/editar/desativar/reativar/excluir descontos fixos ou percentuais. A loja é sempre derivada da sessão em `/api/coupons`; `store_id` do corpo é ignorado. `lib/coupons.ts` valida código/valor e arredonda em centavos; `lib/couponServer.ts` resolve código ativo por loja.
- Migração nova **`015-coupons.sql`**, ainda **não aplicada remotamente nesta entrega**: tabela `coupons`, código único por loja, RLS por dono e `orders.coupon_code`. Executar no ref `kiljjvheasxinbzlguyd` antes do push/deploy. Sem tabela, gestão/cotação retornam ativação pendente; checkout sem cupom continua funcionando e omite a coluna nova. Conferir `DEPLOY.md`.
- Carrinho com ícone/quantidade/subtotal na vitrine, botão inferior e edição de quantidades no checkout; loja fechada permite revisar, mas não enviar. Campo Cupom → Aplicar cota `/api/public/coupon` pelo catálogo real. Alterar itens invalida a cotação; o checkout sempre reconsulta o cupom. Desconto limitado aos produtos, não ao frete; um cupom por pedido; total deve permanecer positivo. Valor aberto não aceita cupons. Snapshot do código e desconto no pedido não depende da existência futura do cupom. Pagamentos já emitidos não são alterados.
- Nova suíte `npm run test:coupons`; testes cobrem isolamento por loja, validação, alteração/desativação entre cotação e envio, preço/total divergente, indisponibilidade e soma exata do MP. A verificação de navegador local usa Next e handlers reais com Supabase HTTP em memória, sem pedidos, pagamentos ou gravações de produção. Validação remota de RLS/migração/deploy continua pendente. Não retomar a recuperação MP automaticamente por esta melhoria.
- Resultado desta entrega: **42 testes** (cupons/comércio/segurança/aparência) e build passaram. Navegador verificou gestão e persistência de cupons, retorno com histórico/reload e acesso direto, carrinho vazio/quantidades, invalidação da cotação após alteração, desativação antes do envio sem pedido, compra COD com total R$ 20,50 (20 − 4 + 4,50), ausência de overflow nos seis modelos em 320/390/1440px e fechamento por Escape. Zero erros JavaScript. Dependências de dados/MP simuladas; RLS e pagamento reais não foram exercitados.

## White Label — contratos de manutenção
- Leia `ROADMAP.md` (seção White Label), `DEPLOY.md` (migração 014) e `docs/GUIA-LOJISTA.md` ao alterar o editor ou orientar sua ativação.
- `app/components/storefront/Storefront.tsx` e seu CSS renderizam a vitrine e a prévia. Os modelos mudam a apresentação; preços, disponibilidade, horários, frete e autorização de compra continuam no núcleo existente. Escolher Studio não cria agenda, nem Atelier cria variações/estoque.
- O catálogo é obrigatório; apresentação, sobre e contato são opcionais e reordenáveis. Logo/capa/nome continuam em `/settings`; fotos/preços/categorias em `/products`. Trocar modelo preserva o catálogo. Ocultar o selo aberto/fechado não altera o bloqueio do checkout fora de horário.
- “Salvar rascunho” persiste sem mudar o público; “Publicar aparência” grava rascunho/publicado atomicamente. “Restaurar publicado na prévia” só restaura o estado de edição, sem publicar ou oferecer histórico de versões. Para voltar ao visual original, escolher Original e publicar.
- A revisão do editor evita sobrescrita entre abas: 409 pede recarga e não deve descartar silenciosamente as alterações. O identificador da loja vem da sessão, nunca do corpo enviado pelo navegador. Não expor rascunho em parâmetro de URL pública.
- Preserve a validação de opções, limites de texto e contraste de 4,5:1. O texto dos botões escolhe preto/branco conforme o destaque. Estilos ficam no escopo da vitrine; medidas relativas ao contêiner mantêm a prévia de celular consistente no desktop. Conferir que sacola fixa e checkout permanecem visíveis.
- Sem configuração publicada, use Original com o destaque anterior da loja. O fallback de tabela ausente só vale para erro explícito de `storefront_settings`; não transformar falhas de permissão/conexão em sucesso, loja inexistente ou catálogo vazio.
- Ao alterar aparência/renderização, executar `npm run test:storefront` e `npm run build`; ao tocar o núcleo de compra, também `npm run test:commerce`, e políticas de autorização exigem `npm run test:security`. Verificar prévia, publicação e carrinho em celular com dependências de teste; não criar pedidos reais como teste visual.

## Visão
SaaS multi-lojista para o pequeno comércio (lanchonete, restaurante, delivery, conveniência/distribuidora, brechó, salão, artesão, loja de roupas, etc.). O lojista monta um **cardápio/catálogo digital**, ganha uma **vitrine pública** e gera **links de pagamento** (Pix/crédito/débito) para enviar no WhatsApp ou cobrar por QR no balcão. O dinheiro das vendas cai **direto na conta do lojista** (token MP por loja). **Sem taxa por venda.** Monetização: **assinatura de R$ 29,90/mês com 60 dias de teste grátis** (cobrada na conta MP da plataforma).

## Stack
- **Next.js 15.5.28 + React 19.2.0** (App Router) + TypeScript, conforme `package.json`; consultar o manifesto/lock atuais antes de atualizar dependências.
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
    products/ + [id] (+ upload)   categories/ + [id]   storefront/ (rascunho/publicação da aparência)
    create-link/ (manual, bloqueia sem acesso)   webhook/ (venda, por loja)   orders/ + [id]/delivery (avançar status)
    public/store/[slug]/  public/order/[id]/ + confirm ("recebi")  public/checkout/ (carrinho + valor aberto + pgto na entrega)  (force-dynamic)
    billing/ subscribe · pay-once · webhook   (mensalidade na conta da plataforma; webhook emite subscription_events)
    admin/ metrics · stores + [id] + [id]/ver · admins · export   (console do operador)
    cron/ (expira pedidos + lembretes + emitExpiredIfNew)
  dashboard/ (+ entregas/ = painel de despacho)   orders/+[id]   new-order/   products/   settings/ (+ aparencia/)   onboarding/   assinatura/   login/   signup/
  loja/[slug]/ (vitrine + carrinho + checkout)   p/[id]/ (pedido público: rastreio/timeline + "recebi")
  admin/ (visão geral) · admin/lojistas/[id] (ficha) · admin/lojistas/[id]/ver (ver como lojista) · admin/equipe
  documentacao/ (pública)
  components/QrCode.tsx  components/SiteChrome.tsx (rodapé Techvel + botão WhatsApp suporte)
lib/
  supabase/ (server, admin, client)
  auth.ts  store.ts (isStorePro/hasAccess/trialEndISO/MONTHLY_PRICE_BRL/TRIAL_DAYS; reexporta SEGMENTS)
  segments.ts (lista compartilhada client/server: SEGMENTS/StoreSegment/isStoreSegment/normalizeStoreSegment/segmentLabel)
  storefrontTheme.ts (modelos, JSON v1, validação/contraste e fallback Original)
  delivery.ts (configuração e cotação por área)  orderAmounts.ts (valores em centavos + itens MP com desconto/frete exatos)
  reorder.ts (histórico local v1/v2 + recomposição do carrinho)  deliveryStatus.ts (cadeias/labels client/server + trackingComplete)
  checkout.ts (createStoreOrder — helper compartilhado; grava pay_method/change_for; pula MP se pague-na-entrega)
  billing.ts (preapproval + checkout + applyBillingWebhookEvent + verifyWebhookSignature)
  orderEvents.ts (máquina de estados de entrega: chainFor/nextStatus/isTerminal/STATUS_LABEL/setDeliveryStatus/logOrderEvent)
  hours.ts (horário de funcionamento: isOpenNow/nextOpenLabel/hasHours/DIAS — fuso America/Sao_Paulo, trata faixa cruzando meia-noite)
  admin.ts (getAdminUser/hasRole; AdminRole owner|ops|suporte)  adminAudit.ts (logAdmin)  subscription.ts (logSubEvent/emitExpiredIfNew)
  storage.ts  crypto.ts  email.ts (sendNewOrderEmail + remetente via EMAIL_FROM)
  accessPolicy.ts  orderPolicy.ts  publicCheckout.ts  outputEncoding.ts  serverSecrets.ts (políticas e codificação de segurança)
types/index.ts   middleware.ts (protege rotas · bloqueia acesso expirado → /assinatura · gate de /admin)
scripts/migrations/ (008-admin-console · 009-subscription-events · 010-delivery-core · 011-business-hours · 012-security-hardening · 013-delivery-pricing · 014-storefront-themes)
scripts/rotate-encryption-key.js (rotação sem recadastro, exige chave anterior)
tests/security-hardening.test.ts (npm run test:security)
tests/commerce-upgrades.test.ts + checkout-integration.test.cjs (npm run test:commerce; dependências externas simuladas)
tests/storefront-theme.test.ts + storefront-editor.test.cjs (npm run test:storefront; configuração e handlers com banco simulado)
e2e/  (suíte Playwright + TESTE-MANUAL.md — fora do git via .gitignore)
docs/ (GUIA-LOJISTA.md, RESEND-SETUP.md, ADMIN-CONSOLE.md, FASE-7-DELIVERY.md, PLANO-DE-TESTES.md, este SKILL)   marketing/ (gitignored)
```

## Modelo de dados (Supabase, schema public, RLS ativo)
- **stores**: id, owner_id→auth.users, name, slug(unique), whatsapp, notify_email, `mp_access_token_enc`, `plan` ('free'|'pro'), `pro_until` (acesso/trial; expira quando passa), `suspended`, `mp_subscription_id`, created_at. **Fase 6:** `segment` (check inclui **'food','moda','servicos','conveniencia','outros'** — 'conveniencia' entrou na migração 010; default 'outros'), `logo_url`, `cover_url`, `accent_color` (hex), `selfservice_enabled`, `pay_on_delivery_enabled`, `open_amount_enabled`, `open_amount_label`. **Fase 7.2:** `business_hours` (jsonb, migração 011) — `{seg..dom: [{open,close}]}`, array vazio/ausente = fechado no dia.
- **categories**: id, store_id→stores, name, sort_order, created_at. RLS por dono.
- **storefront_settings** (migração `014`): store_id→stores (PK), draft/published JSONB, revision inteiro e updated_at. RLS SELECT/INSERT/UPDATE por dono; anônimo sem acesso. Leitura pública via API service_role com whitelist de published. Migração ainda não aplicada remotamente nesta entrega.
- **products**: id, store_id, name, price, active, `description`, `image_url`, `category_id`→categories (on delete set null), `sort_order`, `sold_out`, created_at.
- **orders**: id (text uuid), store_id, customer_name/contact/email, items(jsonb), discount, total, payment_methods(text[]), expires_hours, mp_preference_id, payment_link, `status` ('pending'|'paid'|'expired'|'cancelled'), whatsapp_message, created_at, paid_at, reminded_at. **Fase 6:** `fulfillment` ('delivery'|'pickup'|null), `address`, `notes`, `pay_on_delivery`, `source` ('manual'|'selfservice'|'open_amount'). **Fase 7.1:** `delivery_status` (NOT NULL default 'recebido', check: recebido·confirmado·em_separacao·saiu_entrega·entregue·pronto_retirada·retirado·cancelado — 8 valores, **sem 'devolvido'**), `delivered_at`, `delivered_by` ('cliente'|'lojista'), `pay_method` ('pix'|'cartao'|'dinheiro'), `change_for` (troco, só dinheiro).
- **order_events** (Fase 7.1): id, `order_id`→orders (**text**, on delete cascade), `status` (texto livre), `by` ('cliente'|'lojista'|'sistema'), note, created_at. RLS: SELECT só pra dona da loja; escrita via service_role (rotas de despacho/confirm).
- **platform_admins** (Fase 8): user_id→auth.users (PK), `role` ('owner'|'ops'|'suporte', default 'ops'), `active`, created_at. RLS: 1 policy de self-read (`auth.uid()=user_id`, usada pelo middleware); escrita só via service_role.
- **store_notes** (Fase 8): id, store_id, admin_id, note, created_at. RLS ligado, **sem policy** (só service_role).
- **admin_audit_log** (Fase 8): id, admin_id, `admin_email`, `action`, target_store, meta(jsonb), created_at (+índices). Grava toda ação sensível. Só service_role.
- **subscription_events** (Fase 8.3): id, store_id, `type` (check com 10 valores: trial_started·subscribed·renewed·payment_avulso·expired·cancelled·access_granted·access_revoked·suspended·unsuspended), `amount`, meta, created_at (+índices). **Fonte de verdade de MRR/churn/conversão.** Só service_role.
- **Migração 012:** `billing_webhook_events` deduplica eventos; RPC `apply_billing_webhook_event` reclama evento, bloqueia a loja, estende acesso e grava histórico numa transação. `public_checkout_rate_limits` + RPC `claim_public_checkout` limitam checkout por loja/cliente. RLS ativo, execução das RPCs restrita a service_role. Verificar instalação no banco; checkout depende da RPC e falha se ela estiver ausente.
- RLS: lojista só acessa o que é dele. Webhook/cron/admin/vitrine/billing/rotas públicas usam service_role (admin client). Storage `product-images`: leitura pública; escrita só na pasta `{store_id}/`.

## Auth & papéis
- **Supabase Auth** (email/senha) via `/api/auth*`. Middleware protege rotas, redireciona sem-loja → `/onboarding` e **acesso expirado → `/assinatura`** (o gate de acesso **pula** rotas `/admin`).
- **Admin da plataforma (Fase 8):** fonte de verdade é a tabela **`platform_admins`** com papéis `owner`/`ops`/`suporte`. `ADMIN_EMAILS` é **bootstrap** somente quando a consulta teve sucesso e não existe linha persistida; linha inativa ou erro negam acesso. Remover o fallback após cadastrar o primeiro owner. `getAdminUser()`/`hasRole()` em `lib/admin.ts`. Gate em 2 camadas: middleware trava `/admin/*` (admin ativo sim/não — **não** checa papel) + cada `/api/admin/*` revalida papel. `/api/store` retorna `is_admin`/`admin_role` (derivados de `getAdminUser`, **não** de coluna em stores). Conta administrativa de referência: andrescherer0@gmail.com; confirmar a linha ativa no banco.

## Modelo de acesso / assinatura
- Toda loja nova entra com **trial de 60 dias** (`plan='pro'`, `pro_until = hoje+60`; emite `subscription_events` trial_started). Acesso ativo = não suspensa e `pro_until` no futuro (`isStorePro`/`hasAccess`). **Com acesso ativo, tudo é liberado.**
- Expirado → bloqueado; só `/assinatura` fica acessível; vitrine cai pra lista simples (esconde foto/descrição/categoria, sem apagar nada).
- **Cobrança (Fase 2):** na conta MP **da plataforma** (`PLATFORM_MP_ACCESS_TOKEN`), via `lib/billing.ts`: assinatura recorrente (`/api/billing/subscribe` → preapproval, Pix Automático/cartão) ou avulso (`/api/billing/pay-once` → Checkout Pro). `/api/billing/webhook` consulta o provedor e aplica `applyBillingWebhookEvent` (+31d e histórico, uma vez por evento). A integração envia `notification_url` na criação; consultar a documentação MP vigente ao alterar notificações.

## Núcleo de delivery (Fase 7.1)
Separa **pagamento** (`status`) de **entrega** (`delivery_status`). Duas cadeias: entrega = `recebido→confirmado→em_separacao→saiu_entrega→entregue`; retirada = `recebido→pronto_retirada→retirado` (+`cancelado` fora da cadeia).
- **`lib/orderEvents.ts`**: `setDeliveryStatus(order, status, by)` carimba `delivered_at/by` no terminal. Só a ação do **lojista autenticado** liquida pagamento na entrega pendente (`paid`, evento `pago_na_entrega`); confirmação do cliente encerra apenas a entrega. Se o cliente confirmou primeiro, `settlePayOnDelivery` permite ao lojista registrar a cobrança via `{action:'settle_payment'}`. `logOrderEvent` é best-effort.
- **Painel de despacho** `/dashboard/entregas`: lista pedidos **que têm `fulfillment`**, separa ativas × concluídas, avança um passo (`POST /api/orders/[id]/delivery {action:'advance'}`) ou cancela (`{status:'cancelado'}`), mostra forma de pgto/troco/endereço/obs.
- **Rastreio público** `/p/[id]`: timeline (checkmarks pela posição do status) + botão **"Recebi meu pedido ✓"** (`POST /api/public/order/[id]/confirm`, só em `saiu_entrega`/`pronto_retirada`).
- **Checkout**: forma de pagamento na entrega (Pix/cartão/dinheiro) + troco (só dinheiro), na vitrine e em `/api/public/checkout`. Pague-na-entrega pula o MP (sem link).

## Conveniência/Delivery avançado (Fase 7.2)
- **Horário de funcionamento** (`stores.business_hours`, `lib/hours.ts`): editor por dia com faixas em `/settings` (dia sem faixa = fechado). `isOpenNow` calcula pela hora de São Paulo e trata faixa que cruza a meia-noite. Vitrine mostra selo **🟢 Aberto / 🔴 Fechado (abre {quando})**; `/api/public/store/[slug]` retorna `is_open`/`next_open`; **checkout bloqueado fora do horário** na UI e no servidor (`/api/public/checkout` recusa com 403).
- **Recompra em 1 toque**: a vitrine guarda o último pedido do dispositivo em `localStorage` (`l2p_last_{slug}`) e mostra "🔄 Pedir de novo" que repõe o carrinho (só itens que ainda existem).
- **Aviso ao cliente por WhatsApp**: no despacho, botão "📱 Avisar cliente" abre `wa.me` com mensagem por status + link de rastreio `/p/[id]` (envio manual — não é WhatsApp API).
- **Complemento em código — 7/dez/2026:** `Conveniência / Distribuidora` disponível no onboarding e settings, ambos usando `lib/segments.ts`; API valida pela mesma lista (segmento fornecido inválido → 400; omitido preserva o existente). Catálogo e vitrine têm textos próprios de conveniência; ficha/espelho admin exibem nome legível. Reutiliza migração `010`, sem nova migração. Confirmar deploy e persistência no ambiente de destino; não assumir publicação a partir do código local. Pesquisa pública de Zé Delivery/Jão e prioridades futuras registrada em `ROADMAP.md`, seção 7.2.
- **Upgrades de compra/entrega em código — 7/dez/2026:** atalhos por categoria; recompra consulta catálogo atual, exclui indisponíveis e informa preço alterado. Histórico local v2 guarda somente id/quantidade/preço; lê legado e descarta formatos inválidos. Não é histórico de cliente entre aparelhos.
- **Frete (migração `013`):** `stores.delivery_settings` contém `{enabled,minimum_order,estimate_min,estimate_max,zones:[{id,name,fee}]}`. Até 30 áreas únicas. `null` mantém entrega sem taxa/área; quando habilitado, somente entrega exige área válida e mínimo em produtos. Retirada fica isenta; valor aberto não cria entrega. O cliente declara a área e o lojista confere o endereço; não há geocodificação. Pedido salva `delivery_fee`/`delivery_zone`/`delivery_estimate_min/max` como snapshots; preço/frete são calculados no servidor, `expected_total` divergente retorna 409 sem pedido/cobrança. O cliente atualiza o carrinho e precisa revisar. `orderAmounts.ts` garante a soma em centavos na preferência MP (frete separado e desconto só nos produtos). Ver `DEPLOY.md`: aplicar `013` no ref correto **antes do push**, que aciona deploy automático.
- **Rastreio:** `/p/[id]` consulta a cada 15s só quando visível, cancela requisições antigas, preserva último dado em erro transitório e permite atualização manual. Para ao concluir entrega+pagamento (COD entregue mas pendente continua consultando). Timeline mostra horários reais em São Paulo e histórico de eventos. Confirmação de cliente não liquida pagamento; erro ao confirmar é exibido. API diferencia 404 de falhas temporárias 503 e responde sem cache. Cadeias/labels compartilhadas pelo despacho, página pública e servidor em `lib/deliveryStatus.ts` (reexportadas por `orderEvents.ts`).
- **Validação local da entrega de comércio:** 14 testes de comércio + 9 de segurança e build passaram, incluindo compatibilidade com schema sem 013. Navegador mobile com Supabase HTTP local simulado verificou configurações salvas/reabertas, categorias, recompra, checkout com revisão de preço 409, persistência de frete/prazo, polling/pausa em aba oculta/recuperação de 503, histórico e confirmação com erro/sucesso, seguida de liquidação COD autenticada. MP online foi verificado por preferência simulada nos testes, sem pagamento real. Isso não confirma a migração `013` completa no banco remoto; `stores.delivery_settings` foi observado, mas os snapshots de `orders` precisam ser conferidos. Estado Git mais recente registrado na retomada acima.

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
6. **Delivery:** lojista avança o pedido no `/dashboard/entregas`; cliente acompanha e confirma em `/p/[id]`; liquidação de pagamento na entrega exige ação autenticada do lojista.
7. Vitrine `/loja/[slug]` (aparência publicada por loja; agrupada por categoria; busca; carrinho/checkout; valor aberto; slug editável em `/settings`). Editor em `/settings/aparencia`: modelo → personalizar → prévia → rascunho/publicar.
8. Console: admin opera lojistas/planos/métricas em `/admin`; toda ação sensível é auditada.
9. `/assinatura`: status + assinar/pagar; `/api/cron`: expira pedidos + lembretes + `emitExpiredIfNew`.
10. Global: `SiteChrome` = rodapé "Techvel Consulting" + suporte WhatsApp e "Reportar um erro" nas páginas da plataforma. Na versão local, a vitrine `/loja` não recebe esse rodapé; suporte também fica oculto em `/p`.

## Variáveis de ambiente (Vercel)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ENCRYPTION_KEY` (32B base64), `ENCRYPTION_KEY_PREVIOUS` (somente na transição com a chave anterior disponível), `NEXT_PUBLIC_URL`, `ADMIN_EMAILS` (bootstrap), `CRON_SECRET`, `PLATFORM_MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `RESEND_API_KEY` (opcional), `EMAIL_FROM`. Ver `.env.example` e `docs/RESEND-SETUP.md`.

- `.env.local` é privado e ignorado pelo Git; `.env.example` contém somente exemplos/valores públicos. Inspecionar presença/formato sem imprimir segredos, inclusive em diffs.
- URLs Supabase de servidor e navegador devem apontar ao mesmo projeto. A chave pública vai em `NEXT_PUBLIC_SUPABASE_ANON_KEY`; a chave privilegiada somente em `SUPABASE_SERVICE_ROLE_KEY`, nunca com prefixo público.
- `NEXT_PUBLIC_URL=http://localhost:3000` no desenvolvimento; domínio público HTTPS em produção. Webhooks MP precisam alcançar uma URL pública.
- Tokens MP de **cada loja** ficam em `stores.mp_access_token_enc`; `PLATFORM_MP_ACCESS_TOKEN` é **outro token**, usado nas mensalidades. `ENCRYPTION_KEY` não é um token MP.
- Na Vercel, Secret/Sensitive de Production/Preview não pode ser revelada ou baixada por `env pull`/`env run`. Fornecer os valores por meio privado local quando necessário. Alterar variáveis exige novo deploy; não sobrescrever `.env.local` com um pull que omite segredos.
- A chave nova deve ser guardada em gerenciador de senhas. Para preservar tokens antigos sem recadastro, usar chave nova + anterior, fazer deploy, executar o script primeiro com `--dry-run`, depois a rotação e só remover a anterior após verificar os tokens. Scripts Node independentes não carregam `.env.local` automaticamente; fornecer ambiente explicitamente.
- Sem chave anterior recuperável, a alternativa escolhida é recadastrar tokens de cada loja sob a chave nova; não executar o script de rotação sem a chave anterior. Alertar sobre a interrupção de pagamentos até o recadastro. A simples presença de `mp_access_token_enc`/`has_mp_token` não comprova que a chave atual consegue abri-lo.
- `MP_WEBHOOK_SECRET` é a assinatura secreta da aplicação MP; no código atual sua ausência desativa a verificação de assinatura. Configurar para produção e verificar notificações; não tratar o campo vazio como configuração segura concluída.

## Estado atual (no ar / em código)
- Hardening implementado: catálogo/preços validados no servidor, rate limit distribuído, autorização operacional, revogação de admin, liquidação COD restrita ao lojista, billing idempotente, codificação de CSV/HTML e cron Bearer fail-closed. Detalhes e limites: `docs/SECURITY-FIXES-2026-11-02.md`. Não confundir implementação local com validação em produção.
- Atualização de compatibilidade: Next 15 exige `await params` nos handlers dinâmicos e `await cookies()`; `supabaseServer()` é assíncrono e seus chamadores usam `await`. `package-lock.json` versionado; suíte `e2e/` independente excluída do tsconfig principal. Build e 9 testes de segurança passaram em novembro de 2026; auditoria npm tinha zero avisos naquele momento e deve ser refeita ao atualizar dependências.
- Fases 1–5 originais (multi-lojista, catálogo, QR/recibo/página pública, cron/config/dashboard, vitrine).
- Cardápio Fase A (categorias, foto, descrição, esgotado, vitrine + busca); slug editável; aviso ao cliente (wa.me/email).
- Assinatura: trial 60d + bloqueio + `/assinatura`; **Fase 2 billing** — **validado/OK** (André).
- **Fase 6:** segmento, identidade da vitrine, carrinho self-service + checkout, valor aberto, pague-na-entrega, `lib/checkout.ts`, notificação de novo pedido.
- **Fase 7.1 (entregue):** `delivery_status` + `order_events`, painel de despacho `/dashboard/entregas`, timeline + "recebi" em `/p`, forma de pagamento + troco no checkout, segmento `conveniencia` no banco. Migração `010`.
- **Fase 7.2 (entregue):** horário de funcionamento por dia/faixas (`business_hours` + `lib/hours.ts`), selo aberto/fechado + bloqueio de checkout, recompra em 1 toque (localStorage), aviso ao cliente por WhatsApp no despacho. Migração `011`.
- **Fase 8 (entregue):** Console Admin — `platform_admins`+papéis+auditoria (8.1), ficha + métricas (8.2), `subscription_events` p/ MRR/churn/conversão + timeline (8.3), export CSV, gestão de equipe, "ver como lojista" auditado. Migrações `008`/`009`.
- **Documentação pública** `/documentacao`; rodapé/suporte global; botão Admin no dashboard p/ contas admin.

## Próximos passos (ver `ROADMAP.md`)
- **Validação em produção pendente:** conferir deploy e instalação completa das migrações `010`–`016`, incluindo cupons e cadastro assistido/SMTP/convites. `011` foi restaurada e `stores.delivery_settings` foi observado em produção anteriormente; isso não confirma demais campos/tabelas. Checks locais não comprovam schema/deploy/MP remoto. A recuperação dos tokens MP continua sem confirmação, para retomar quando o usuário solicitar.
- **White Label após o editor:** identidade da loja na página do pedido, e-mails, metadados/compartilhamento; depois domínio próprio e PWA. Modelos e personalização do catálogo já estão implementados, não refazer o estudo como se fossem apenas proposta.
- **Fase 7.2 pós-entrega:** notificação **ativa/push** por status (fora da página ainda é wa.me manual), histórico entre dispositivos. Ver pesquisa em `ROADMAP.md`.
- **Fase 7.3:** `drivers`/`driver_id`, toggle `uses_drivers`, ponte EntregaRápida (`ext_delivery_ref` + `/api/delivery/webhook`), geocodificação/frete por distância. Núcleo de frete por área declarada já existe na migração `013`.
- **Billing:** cancelamento/gestão da assinatura; `MP_WEBHOOK_SECRET`; lembretes D-7/D-1; sincronizar ciclo real do MP.
- **Console admin:** gate de papel no middleware; ações de plano na ficha; ARPU/LTV + render de `adocao`/`bySource`; relatório mensal.
- **Fase 9 (verticais):** moda (tamanho/cor+estoque); serviços (agendamento). **Fase 10:** relatórios do lojista, equipe por loja, WhatsApp oficial, PWA. Cupons fixos/percentuais implementados localmente na migração `015`; verificar instalação/deploy.
- Configurar Resend em produção; atualizar E2E (assinatura + checkout público + ciclo de delivery + console).

## Notas de desenvolvimento / pitfalls
- **MP venda:** não pagar com a mesma conta dona do token. **MP billing:** token da plataforma é separado; a integração atual envia `notification_url` na criação.
- **MP preferência:** cada item precisa de `id` (string) — já tratado em `lib/checkout.ts`.
- **Segmentos:** `lib/segments.ts` é a lista compartilhada por API/onboarding/settings; nunca importar `lib/store.ts` em componentes client, pois contém dependências Supabase de servidor. `conveniencia` requer a migração `010` no banco. Os mapas de textos do catálogo/vitrine usam `Record<StoreSegment, ...>` para exigir cobertura de todos os segmentos; segmento ausente/desconhecido na leitura usa os textos de `outros`.
- **E-mails:** sem `RESEND_API_KEY`/domínio verificado, o envio falha silencioso. `EMAIL_FROM` tem que casar com domínio verificado.
- **Delivery:** o painel de despacho **só mostra pedidos com `fulfillment`** (valor aberto/manual sem fulfillment não aparecem). O ramo `{status:X}` de `/api/orders/[id]/delivery` aceita qualquer dos 8 status sem validar transição (a UI só usa pra 'cancelado'). Confirmação do cliente encerra apenas a entrega; pagamento na entrega só vira `paid` por ação autenticada do lojista. `order_events.by` usa **'lojista'** (não 'operador'); não existe 'devolvido'.
- **Divergências código × spec:** `docs/FASE-7-DELIVERY.md` e `docs/ADMIN-CONSOLE.md` descrevem o plano completo. Não existem `drivers`, tabela `delivery_zones`, ponte EntregaRápida, `/admin/login`, layout de console separado, impersonação por cookie ou Chart.js. Frete existe no modelo de áreas em JSONB `stores.delivery_settings` + snapshots no pedido (migração `013`), sem GPS/raio. `business_hours` entrou na 7.2. `subscription_events` é um acréscimo além da spec do console.
- **Admin:** nunca retornar o token MP descriptografado (só `has_mp_token`). Seed do 1º admin é manual (INSERT comentado na migração 008) — usar `ADMIN_EMAILS` somente como bootstrap quando não existe linha persistida. Linha inativa ou erro de consulta falham fechado. Middleware lê `platform_admins` via anon (policy self-read); `getAdminUser` lê via service_role.
- **Rotas públicas** (`/loja`, `/p`, `/api/public/*`, `/documentacao`) precisam de `export const dynamic = 'force-dynamic'` e estão fora do matcher do middleware; a autorização do `/p`/confirm é o próprio uuid (mutação sem auth — intencional).
- `NEXT_PUBLIC_*` são embutidas no build → toda mudança exige novo deploy.
- O projeto usa agendador externo para `/api/cron`, com `Authorization: Bearer CRON_SECRET`; segredo em query string não é aceito. Ausência de configuração retorna 503 e credencial inválida retorna 401. Consultar o plano Vercel vigente antes de propor migração do agendamento.
- **Status de entrega:** importar labels/cadeias no client de `lib/deliveryStatus.ts`, nunca de `lib/orderEvents.ts` (contém service_role). O servidor reexporta a API anterior para compatibilidade.
- Validar mudanças de runtime com `npm run build` e, quando afetarem as políticas de segurança, `npm run test:security`. Aparência/editor: `npm run test:storefront`. Frete/checkout/recompra/rastreio: `npm run test:commerce` (sem conexão externa). Executar E2E pelo projeto separado em `e2e/`, com banco de teste e credenciais apropriadas. Não reutilizar produção para testes que criam/apagam dados.
