# Deploy — GitHub → Vercel (Fase 1: multi-lojista)

## Variáveis de ambiente (Vercel + .env.local)

| Variável | Valor |
|---|---|
| `SUPABASE_URL` | `https://kiljjvheasxinbzlguyd.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role do dashboard Supabase |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://kiljjvheasxinbzlguyd.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_HPIruJ4gQ_RRVF7ihoh5Fw_t8Aoxnn0` |
| `ENCRYPTION_KEY` | Gere uma chave exclusiva: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `ENCRYPTION_KEY_PREVIOUS` | Somente durante rotação; remova após recriptografar todos os tokens |
| `RESEND_API_KEY` | API key do Resend (opcional, p/ email) |
| `CRON_SECRET` | Segredo do cron (`/api/cron`) — lembrete/expiração |
| `ADMIN_EMAILS` | Emails (separados por vírgula) com acesso ao `/admin` |
| `NEXT_PUBLIC_URL` | URL pública do app (ex: `https://link2pay.vercel.app`) |

> **Cron (lembrete/expiração):** o plano free do Vercel não permite Cron Jobs, então não há agendamento no `vercel.json`. O endpoint `/api/cron` continua existindo e protegido por `CRON_SECRET`. Para rodar automaticamente, use um agendador externo gratuito (ex.: cron-job.org) chamando uma vez por dia:
>
> Envie `GET https://link2pay.vercel.app/api/cron` com o header
> `Authorization: Bearer SEU_CRON_SECRET`. A rota falha fechada se o segredo não estiver configurado.
>
> (No plano Pro do Vercel dá pra voltar a usar `crons` no `vercel.json`.)

> **Service role key:** https://supabase.com/dashboard/project/kiljjvheasxinbzlguyd/settings/api-keys

**Não são mais usadas** (pode remover do Vercel): `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`,
`JWT_SECRET`, `MP_ACCESS_TOKEN`, `NOTIFY_EMAIL`.
O token do Mercado Pago de **venda** e o email de aviso agora são **por loja** (cadastrados no onboarding).

## Supabase Auth
Por padrão a **confirmação de email vem ligada**. Para cadastro instantâneo (sem confirmar email),
desligue em Authentication → Providers → Email → **Confirm email**. Caso contrário, o lojista
precisa confirmar o email antes do primeiro login.

## Novo fluxo do app
1. `/signup` — lojista cria conta.
2. `/onboarding` — cria a loja e cola o **Access Token de produção** do Mercado Pago dele.
3. `/dashboard` — gera links; cada link usa o token da própria loja e o dinheiro cai na conta dele.

O login fixo de admin acabou — você cria sua própria conta de lojista.

## Subir e publicar
```bash
git add .
git commit -m "Fase 1: SaaS multi-lojista (Supabase Auth + loja + token MP por loja)"
git push
```
Adicione/atualize as variáveis acima no Vercel **antes** do deploy. Depois é só `git push` pra redeploy.

## Painel de administração (`/admin`)
`ADMIN_EMAILS` serve apenas para criar o primeiro owner quando ainda não existe linha em
`platform_admins`. Depois do seed, remova a variável do ambiente. Uma linha inativa sempre
revoga o acesso, mesmo que o email ainda apareça no fallback. O `/admin` lista lojistas, emails, plano,
**tempo restante de Pro**, nº de pedidos e receita processada. Botões para **ativar/estender Pro
(+30d / +90d)** ou **tornar Free** — a forma recomendada de gerir os contratos.

Alternativa por SQL (Supabase): `update public.stores set plan='pro', pro_until = now() + interval '30 days' where slug = 'slug-da-loja';`

## Cobrança da plataforma (Fase 2 — assinatura R$ 29,90/mês)

Modelo: **teste grátis de 60 dias** (toda loja nova) → depois **cobrança recorrente** (Pix Automático/cartão) ou **avulso** (Pix/cartão), tudo na **conta MP da plataforma** (≠ token de venda de cada loja). Acesso expirado → bloqueado em `/assinatura`.

**Variáveis novas (Vercel):**

| Variável | Valor |
|---|---|
| `PLATFORM_MP_ACCESS_TOKEN` | Access Token de produção da **sua** conta MP (recebe as mensalidades) |
| `MP_WEBHOOK_SECRET` | (opcional) segredo do webhook da app MP, p/ validar a assinatura `x-signature` |

**Configuração no painel do Mercado Pago (Suas integrações → sua aplicação → Webhooks):**
- URL de produção: `https://link2pay.vercel.app/api/billing/webhook`
- Eventos: **Pagamentos** (`payment`), **Planos e Assinaturas** (`subscription_preapproval` e `subscription_authorized_payment`).
- Copie o **segredo** gerado para `MP_WEBHOOK_SECRET` (recomendado depois de testar).

**Fluxo:** `/assinatura` → botão *Assinar* (`/api/billing/subscribe` → preapproval → `init_point`) ou *Pagar 1 mês* (`/api/billing/pay-once` → Checkout Pro). O webhook (`/api/billing/webhook`) confirma e **estende o acesso** (+31 dias) na loja. O id da assinatura fica em `stores.mp_subscription_id`.

**Teste:** use [usuários de teste do MP](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/additional-content/your-integrations/test/accounts) (um vendedor de teste pra `PLATFORM_MP_ACCESS_TOKEN` e um comprador de teste pra pagar). Pagamentos de teste não disparam webhook real — use o **Simulador** do painel de Webhooks.

> O antigo limite de 10 links/mês do Free foi **substituído** por este modelo: durante o teste/assinatura ativa, tudo é liberado; expirado, bloqueia.

## Migração de segurança (obrigatória antes do deploy)

Execute `scripts/migrations/012-security-hardening.sql` no SQL Editor do Supabase. Ela instala:

- idempotência transacional para webhooks de cobrança;
- limite distribuído por cliente e por loja no checkout público.

Sem a função de limite instalada, o checkout falha com `503` em vez de operar sem proteção.

### Rotação da chave de criptografia

A chave anteriormente publicada deve ser tratada como comprometida. Para preservar os tokens
Mercado Pago já armazenados:

1. gere uma nova `ENCRYPTION_KEY` com o comando da tabela;
2. configure a chave antiga temporariamente em `ENCRYPTION_KEY_PREVIOUS`;
3. faça deploy do suporte de rotação;
4. rode primeiro `node scripts/rotate-encryption-key.js --dry-run` e depois
   `node scripts/rotate-encryption-key.js` com `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `ENCRYPTION_KEY` e `ENCRYPTION_KEY_PREVIOUS` no ambiente;
5. valide checkout e webhook de venda;
6. remova `ENCRYPTION_KEY_PREVIOUS` e revogue/reemita tokens de lojistas se houver dúvida sobre
   acesso à chave ou aos ciphertexts.

Reescrever o histórico Git é defesa adicional e deve ser coordenado separadamente; a rotação da
chave é obrigatória mesmo que o histórico seja limpo.

## Pendência conhecida (Fase 3)
A página `/orders/[id]` (para onde o cliente volta após pagar) está atrás de login — o cliente
não consegue vê-la. Vira "página pública do pedido" na Fase 3.
