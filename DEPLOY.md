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

## Migração de entrega e frete (013 — antes do push)

**Incidente de 7/dez/2026:** a coluna `business_hours` da migração `011` não existia no projeto correto, apesar de `delivery_settings` já existir. Isso quebrava a consulta da vitrine e o salvamento das configurações. Foi aplicada `alter table public.stores add column if not exists business_hours jsonb` e solicitado reload do schema PostgREST. O slug editado `loja1` estava apenas no formulário, pois o save anterior tinha falhado; o salvamento foi concluído e as três vitrines públicas responderam 200. Não tratar o número maior de uma migração aplicada como prova de que as anteriores existem.

O código de proteção local diferencia falha de banco/credenciais (503) de loja ausente/suspensa (404), valida falhas de catálogo/categorias e aceita ausência explícita das colunas opcionais de `013`. A falta de `011` continua exigindo sua migração para operar os horários. O painel agora separa o link salvo da prévia do endereço em edição. Proteções locais dependem de publicar o código; a correção de `business_hours` já foi feita no banco remoto.

O push em `main` dispara a publicação automática. Antes dele, no projeto Supabase **`kiljjvheasxinbzlguyd`**, execute o conteúdo de `scripts/migrations/013-delivery-pricing.sql` no SQL Editor. A migração é aditiva e pode ser reaplicada: cria `stores.delivery_settings` e os campos de taxa/área/prazo em `orders`; pedidos antigos ficam com taxa zero. Não substitui as migrações anteriores (`010`, `011`, `012`).

Valide primeiro em banco de teste. O upgrade foi verificado localmente com banco/MP simulados; não confirma pagamentos online em produção. Sem `013`, a versão com compatibilidade mantém o catálogo e o checkout legado sem taxas por área; configurações de frete aguardam ativação. O fallback só vale para erro explícito de coluna opcional ausente; permissão/conexão/configuração inválida continuam falhando de forma visível.

Antes de commitar: `npm run test:security`, `npm run test:commerce` e `npm run build`. Após publicar, salve uma área de entrega nas configurações e confira a vitrine e um pedido de teste autorizado. As configurações existentes começam sem taxa por área até o lojista ativar o recurso.

## Aparência e modelos da vitrine (014 — antes do push)

No projeto Supabase **`kiljjvheasxinbzlguyd`**, execute o conteúdo completo de `scripts/migrations/014-storefront-themes.sql` no SQL Editor antes do push. A migração aditiva cria `storefront_settings` com rascunho, publicação, revisão e políticas RLS por dono; não altera produtos, pedidos ou colunas de `stores`. Solicita reload do schema automaticamente. O arquivo é reaplicável e deve ser validado primeiro em banco de teste. Sua execução remota não foi feita nesta entrega.

Sem a tabela, as vitrines continuam no visual Original e o editor informa que aguarda ativação, sem simular salvamento. Após SQL + deploy, abra **Configurações → Aparência da vitrine** (`/settings/aparencia`), salve um rascunho e confirme que a vitrine pública não mudou. Publique e confira celular, categorias, preço e carrinho. Cada loja começa com o visual anterior até publicar uma escolha; nenhum tema é ativado globalmente.

Validação local: `npm run test:storefront`, `npm run test:commerce`, `npm run test:security` e `npm run build`. Os testes de handlers usam dependências simuladas; não substituem validar políticas RLS em Postgres de teste com duas contas, leitura anônima negada e operações cruzadas entre lojas negadas. Não envie `.env.local` ou credenciais ao Git.

As áreas são declaradas pelo cliente e conferidas pelo lojista no endereço; não há validação geográfica por coordenadas. O prazo é uma faixa informada pela loja, a partir da confirmação, e não uma previsão de GPS. Pedidos preservam taxa, nome da área e prazo da criação, mesmo quando a configuração muda.

Para reverter o código, mantenha as colunas e os pedidos já gravados; não exclua dados como parte da reversão. Enquanto versões antigas estiverem em uso, desative as áreas na configuração para não anunciar regras que o checkout antigo desconhece.

## Cupons por lojista (015 — antes do push)

Execute `scripts/migrations/015-coupons.sql` no SQL Editor do projeto **`kiljjvheasxinbzlguyd`** antes do push que aciona a Vercel. A migração é transacional: cria `coupons` com códigos únicos por loja, RLS por proprietário e a coluna opcional `orders.coupon_code` para o histórico. Não apaga nem altera os descontos existentes.

Depois do deploy, abra **Configurações → Cupons** (`/settings/cupons`). Crie um cupom em reais e outro em porcentagem, verifique que outra loja não consegue gerenciá-los e confira o desconto no checkout antes de qualquer teste de pagamento. O desconto incide nos produtos, limitado ao subtotal; o frete permanece integral e o total final precisa ser positivo. Um cupom por pedido; não se aplica ao fluxo de valor aberto nem altera links de pagamento já emitidos.

Sem a migração, a gestão e a validação de cupons informam ativação pendente. Compras sem cupom continuam usando o schema anterior. O checkout revalida o código ativo e os preços por loja; total divergente retorna 409 para revisão, sem criar pedido ou preferência MP. Cotações usam o mesmo limite distribuído do checkout.

Validação local: `npm run test:coupons`, `npm run test:commerce`, `npm run test:security`, `npm run test:storefront` e `npm run build`. As dependências dos testes são simuladas; isso não comprova instalação das políticas no Postgres remoto ou funcionamento de pagamentos reais.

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
