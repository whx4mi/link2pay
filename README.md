# Link2Pay

Gerador de links de pagamento via Mercado Pago. Crie pedidos personalizados, gere links e envie ao cliente via WhatsApp. Receba confirmação por email quando o pagamento for aprovado.

## Setup

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie `.env.example` para `.env.local` e preencha:

```bash
cp .env.example .env.local
```

### 3. Gerar hash da sua senha
```bash
node scripts/hash-password.js SUA_SENHA_AQUI
```
Copie o hash gerado para `ADMIN_PASSWORD_HASH` no `.env.local`

### 4. Configurar Mercado Pago
- Acesse: https://www.mercadopago.com.br/developers/panel/app
- Crie um app ou use o existente
- Copie o **Access Token de produção** → `MP_ACCESS_TOKEN`
- Em **Webhooks**: adicione `https://SEU_DOMINIO/api/webhook` com evento `payment`

### 5. Configurar Resend (email)
- Cadastre em: https://resend.com
- Crie API Key → `RESEND_API_KEY`
- Verifique seu domínio de envio em Resend (ou use o domínio deles para testes)

### 6. Rodar localmente
```bash
npm run dev
```

### 7. Deploy no Vercel
```bash
npx vercel --prod
```
Adicione as variáveis de ambiente no painel do Vercel.

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `MP_ACCESS_TOKEN` | Access token de produção do Mercado Pago |
| `JWT_SECRET` | String aleatória forte para assinar tokens (ex: `openssl rand -hex 32`) |
| `ADMIN_EMAIL` | Seu email de login |
| `ADMIN_PASSWORD_HASH` | Hash bcrypt da sua senha (gerado com o script) |
| `RESEND_API_KEY` | API key do Resend para envio de email |
| `NOTIFY_EMAIL` | Email que receberá as notificações (imscrypt@proton.me) |
| `NEXT_PUBLIC_URL` | URL pública do app (ex: https://link2pay.vercel.app) |

## Fluxo de uso

1. Faça login em `/login`
2. Clique em **Novo Pedido**
3. Adicione cliente, itens, desconto e validade
4. Clique em **Gerar Link**
5. Copie o link ou abra direto no WhatsApp
6. Quando o cliente pagar, você recebe email de confirmação

## Dados

Os pedidos são armazenados em `data/orders.json` (arquivo local). Para produção no Vercel, considere migrar para um banco de dados (Supabase, PlanetScale, etc.) já que o sistema de arquivos do Vercel é efêmero.

> **Nota:** Para persistência em produção, substitua `lib/storage.ts` por chamadas ao Supabase.
