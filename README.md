# Link2Pay

Plataforma SaaS multi-lojista de **links de pagamento** para o pequeno comércio. Cada lojista cria sua conta, conecta o Mercado Pago e passa a gerar links de cobrança (Pix, crédito e débito) para enviar no WhatsApp — o dinheiro cai direto na conta dele. Sem maquininha, sem taxa por venda.

## Funcionalidades

- **Multi-lojista** com Supabase Auth — cada loja isolada por RLS.
- **Onboarding**: cadastro da loja e do Access Token do Mercado Pago (guardado criptografado, AES-256-GCM).
- **Geração de link** de pagamento com Pix, crédito e/ou débito, desconto e validade configuráveis.
- **Envio por WhatsApp** com mensagem pronta.
- **QR Code** do pagamento (cobrança presencial no balcão).
- **Página pública do pedido** (`/p/[id]`) — o cliente acompanha o status e paga sem login.
- **Catálogo de produtos** reutilizável para montar pedidos num clique.
- **Recibo automático** por email para o cliente + **aviso de pagamento** para o lojista (via Resend).
- **Painel** com pedidos, status e total recebido.

## Como funciona

1. Lojista cria conta em `/signup`.
2. Em `/onboarding`, configura a loja e cola o Access Token de produção do Mercado Pago.
3. No `/dashboard`, gera o link de pagamento e envia ao cliente (WhatsApp ou QR Code).
4. O cliente paga; o **webhook** confirma o pagamento (validando com o token da própria loja), marca o pedido como pago e dispara os emails.

## Stack

- **Next.js 14** (App Router) + TypeScript
- **Supabase** — Postgres, Auth e Row Level Security
- **Mercado Pago** — Checkout Pro (preferências + webhook)
- **Resend** — emails transacionais
- **qrcode** — geração de QR Code
- Token MP criptografado com **AES-256-GCM**

## Estrutura

```
app/
  api/
    auth/            login, logout, signup (Supabase Auth)
    store/           cria/atualiza a loja (criptografa o token MP)
    products/        catálogo (CRUD)
    create-link/     gera a preferência MP + pedido
    webhook/         confirma pagamento por loja
    orders/          lista/detalhe (RLS por sessão)
    public/order/    dados públicos do pedido (página /p)
  dashboard/  orders/  new-order/  products/  onboarding/  login/  signup/
  p/[id]/            página pública do pedido
  components/QrCode.tsx
lib/
  supabase/  (server, client, admin)
  auth.ts  store.ts  storage.ts  crypto.ts  email.ts
types/index.ts
middleware.ts        proteção de rotas + sessão
```

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `SUPABASE_URL` | URL do projeto Supabase (server) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role (server-side, webhook) |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do Supabase (cliente/auth) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable/anon key |
| `ENCRYPTION_KEY` | Chave AES-256 (32 bytes base64) p/ o token MP |
| `RESEND_API_KEY` | API key do Resend (opcional, emails) |
| `NEXT_PUBLIC_URL` | URL pública do app |

Gerar `ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencher as variáveis
npm run dev
```

> Em produção a confirmação de email do Supabase pode estar ligada (Authentication → Providers → Email).

## Deploy

Veja `DEPLOY.md` (GitHub → Vercel). As variáveis precisam estar configuradas no Vercel; as `NEXT_PUBLIC_*` são embutidas no build, então toda mudança exige um novo deploy.

## Roadmap

Próximas atualizações em `ROADMAP.md`.
