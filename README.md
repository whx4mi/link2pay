# Link2Pay

Plataforma SaaS multi-lojista para o pequeno comércio brasileiro: o lojista monta um **cardápio/catálogo digital**, ganha uma **vitrine pública** e gera **links de pagamento** (Pix, crédito e débito) para receber pelo WhatsApp ou no balcão. O dinheiro das vendas cai **direto na conta do lojista** (token Mercado Pago por loja) — **sem maquininha e sem taxa por venda**. A plataforma cobra uma **mensalidade fixa** (R$ 29,90), com **60 dias de teste grátis**.

## Funcionalidades

- **Painéis por módulos:** navegação lateral para Admin e lojista, menu móvel, catálogo e configurações separados por tarefa. Organização do código e contratos em [docs/ARQUITETURA-PLATAFORMA.md](docs/ARQUITETURA-PLATAFORMA.md).

- **Multi-lojista** com Supabase Auth — cada loja isolada por RLS.
- **Onboarding**: cadastro da loja + **segmento** (food/moda/serviços/outros) + Access Token do Mercado Pago (criptografado, AES-256-GCM).
- **Cardápio/catálogo digital**: produtos com **categorias, foto, descrição e "esgotado"**; ordenação. Textos do painel adaptam ao segmento.
- **Vitrine pública** por loja (`/loja/[slug]`): catálogo agrupado por categoria, busca, **identidade própria** (logo, capa, cor de destaque). **Slug editável** nas configurações.
- **Conveniência / Distribuidora**: segmento próprio no cadastro/configurações, atalhos de categoria e recompra que revisa preços e remove indisponíveis.
- **Frete por área**: bairros/taxas, pedido mínimo em produtos e faixa de prazo configuráveis; servidor calcula e preserva os valores no pedido. Requer migração `013` antes do deploy (ver `DEPLOY.md`).
- **Pedido self-service na vitrine**: o cliente monta o carrinho, escolhe **entrega ou retirada** (endereço, observações) e **paga online (Pix/cartão)** ou **na entrega**. O pedido cai no painel do lojista, que é **notificado por e-mail**.
- **Link de valor aberto** (opcional): botão para o cliente pagar um valor à escolha (sinal, gorjeta, doação).
- **Geração de link** de pagamento (Pix/crédito/débito), desconto e validade; **QR Code** para o balcão.
- **Página pública do pedido** (`/p/[id]`) — o cliente acompanha e paga sem login.
- **Acompanhamento automático**: atualiza a cada 15s com a página visível e exibe horários do histórico; confirmação de recebimento e liquidação do pagamento na entrega são ações separadas.
- **Avisar cliente**: no pedido pago, botões de WhatsApp/e-mail com mensagens prontas (confirmado, em preparo, saiu para entrega, pronto para retirada).
- **Recibo automático** por e-mail ao cliente + **aviso de novo pedido / pagamento** ao lojista, com dados de entrega (via Resend).
- **Painel de vendas**: faturamento, ticket médio, conversão e gráfico de 6 meses.
- **Modelo de assinatura**: teste de 60 dias → cobrança recorrente (Pix Automático/cartão) ou avulsa; acesso expirado é bloqueado em `/assinatura`.
- **Admin da plataforma** (`/admin`): gestão de lojistas, planos, suspensão; link de acesso no menu só para contas admin.
- **Cadastro assistido e implantação:** Admin cadastra o cliente, prepara dados/catálogo/aparência/cupons e envia convite para o lojista definir sua senha. Gerenciamento por loja, auditado, com pacote e valores privados de implantação/suporte. Requer migração `016` e configuração do Supabase Auth (ver `DEPLOY.md`).
- **Documentação pública** (`/documentacao`) + rodapé institucional (Techvel Consulting) e botão flutuante de suporte no WhatsApp.

## Como funciona

**Para o lojista:** cria conta em `/signup` → configura a loja (nome, **segmento**) e cola o Access Token do MP em `/onboarding` (entra com 60 dias de teste) → monta o cardápio em `/products` e personaliza a vitrine (logo/capa/cor) → divulga `/loja/[slug]`. Recebe pedidos pela própria vitrine (carrinho self-service) ou gerando links/QR manualmente, e é **notificado por e-mail** a cada pedido. Ao fim do teste, assina (R$ 29,90/mês) em `/assinatura`.

**Para o cliente final:** acessa a vitrine, monta o carrinho, escolhe **entrega ou retirada** e **paga online (Pix/cartão) ou na entrega** — ou recebe um link pronto e paga. Acompanha o pedido na página pública. O dinheiro vai direto para a conta MP do lojista.

**Cobrança da plataforma:** a mensalidade é processada na **conta MP da própria plataforma** (separada do token de venda das lojas), via Assinaturas (preapproval) e Checkout Pro; um webhook renova o acesso.

## Stack

- **Next.js 15.5.28 + React 19.2.0** (App Router) + TypeScript
- **Supabase** — Postgres, Auth e Row Level Security
- **Mercado Pago** — Checkout Pro + Assinaturas (preapproval) + webhooks
- **Supabase Storage** — fotos de produto (bucket `product-images`)
- **Resend** — e-mails transacionais (opcional)
- **qrcode** — geração de QR Code
- Token MP de cada loja criptografado com **AES-256-GCM**

## Estrutura

```
app/
  api/
    auth/             login, logout, signup (Supabase Auth)
    store/            cria/atualiza a loja (token MP, slug, trial); is_admin
    products/         catálogo (CRUD) + upload de foto
    categories/       categorias do cardápio (CRUD)
    create-link/      gera a preferência MP + pedido manual (bloqueia sem acesso)
    webhook/          confirma pagamento de venda, por loja
    orders/           lista/detalhe (RLS por sessão)
    public/store/     vitrine pública por slug
    public/order/     dados públicos do pedido (página /p)
    public/checkout/  carrinho self-service + valor aberto (pedido do cliente)
    billing/          subscribe, pay-once, webhook (mensalidade da plataforma)
    admin/stores/     gestão de lojistas (só admin)
    cron/             expira pedidos + lembrete (CRON_SECRET)
  dashboard/ orders/[id] new-order/ products/ settings/ onboarding/ assinatura/
  loja/[slug]/        vitrine pública + carrinho
  p/[id]/             página pública do pedido
  admin/              painel da plataforma
  documentacao/       guia público do lojista
  components/QrCode.tsx  components/SiteChrome.tsx (rodapé + suporte WhatsApp)
lib/
  supabase/ (server, client, admin)
  auth.ts  store.ts  checkout.ts  billing.ts  storage.ts  crypto.ts  email.ts  admin.ts
types/index.ts
middleware.ts         proteção de rotas + bloqueio de acesso expirado
```

## Modelo de dados (Supabase, RLS ativo)

- **stores**: loja, `slug`, `whatsapp`, `notify_email`, `mp_access_token_enc`, `plan`, `pro_until` (acesso/trial), `suspended`, `mp_subscription_id`, `segment`, `logo_url`, `cover_url`, `accent_color`, `selfservice_enabled`, `pay_on_delivery_enabled`, `open_amount_enabled`, `open_amount_label`.
- **categories**: categorias do cardápio (por loja).
- **products**: `name`, `price`, `active`, `description`, `image_url`, `category_id`, `sort_order`, `sold_out`.
- **orders**: pedido, itens (jsonb), total, métodos, status, `payment_link`, `fulfillment`, `address`, `notes`, `pay_on_delivery`, `source`, etc.

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase server (webhook/admin/vitrine) |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase cliente/auth |
| `ENCRYPTION_KEY` | Chave AES-256 (32 bytes base64) p/ o token MP das lojas |
| `NEXT_PUBLIC_URL` | URL pública do app |
| `ADMIN_EMAILS` | E-mails (vírgula) com acesso ao `/admin` |
| `CRON_SECRET` | Segredo do `/api/cron` |
| `PLATFORM_MP_ACCESS_TOKEN` | Access Token de produção da conta MP **da plataforma** (mensalidade) |
| `MP_WEBHOOK_SECRET` | (opcional) valida a assinatura do webhook de billing |
| `RESEND_API_KEY` | (opcional) e-mails transacionais |
| `EMAIL_FROM` | (opcional) remetente dos e-mails; precisa casar com domínio verificado no Resend (ver `docs/RESEND-SETUP.md`). Sem isso, usa o remetente de teste do Resend |

Gerar `ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencher as variáveis
npm run dev
```

> A confirmação de e-mail do Supabase pode estar ligada (Authentication → Providers → Email).

## Testes

Suíte E2E (Playwright) em `e2e/` — fora do versionamento (gitignored). Veja `e2e/README.md`.
Roteiro de teste manual em `e2e/TESTE-MANUAL.md`.

## Deploy

`DEPLOY.md` (GitHub → Vercel). As `NEXT_PUBLIC_*` são embutidas no build — toda mudança exige novo deploy.

## Roadmap

Próximas fases em `ROADMAP.md`. Guia para lojistas em `docs/GUIA-LOJISTA.md` (e online em `/documentacao`). Configuração de e-mail em `docs/RESEND-SETUP.md`.
