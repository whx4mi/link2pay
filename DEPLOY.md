# Deploy — GitHub → Vercel (Fase 1: multi-lojista)

## Distância pelas ruas e telas reais — implementação local em 29/dez/2026

Usuário confirmou **trajeto pelas ruas**. A taxa fixa de bairro tem prioridade; sem correspondência, a opção por km exige endereço da loja, preço/km, frete mínimo e limite de distância. Sem migração nova. A página de apresentação inclui capturas reais do catálogo e do editor móvel, com dados demonstrativos e ampliação acessível.

Para ativar rotas: criar uma chave Standard do openrouteservice no [painel do provedor](https://account.heigit.org/), configurar **`OPENROUTESERVICE_API_KEY`** somente no servidor/Production da Vercel e publicar novamente. Sem chave, o servidor impede habilitar a opção. O CEP e as taxas por bairro continuam sem chave. Não compartilhar a chave no chat/Git nem usar prefixo `NEXT_PUBLIC_`.

Veja [configuração, regras, cotas e validação](docs/FRETE-CEP-E-DISTANCIA.md). Rotas/geocodificação foram exercitadas com provedor simulado; **integração real com chave e endereços de teste ainda pendente**. O usuário continua responsável pelo commit/push. Não houve alteração de produção, preço ou trial.

## Frete por CEP e bairros — primeira etapa local em 29/dez/2026

- Sem nova migração: amplia o JSONB `stores.delivery_settings` da 013. Usa ViaCEP por HTTPS, sem chave de API ou variável nova. Preserva lojas com escolha manual; a identificação por CEP exige ativação explícita em **Configurações → Pedidos e entrega** depois da publicação.
- Lojista informa cidade/UF, bairros ou regiões e taxas. Uma região pode conter vários nomes de bairros. A API consulta somente o CEP; número/complemento e dados pessoais do comprador não vão ao ViaCEP. Consulta com timeout de 5s e cache de 24h no fetch do servidor; respostas do nosso endpoint são no-store.
- Novo `POST /api/public/delivery` compartilha os limites distribuídos do checkout da 012 (30/min por cliente/loja, 120/min por loja, consultas e envios somados). O envio do pedido consulta o CEP no servidor e recalcula bairro/taxa, endereço e total; não aceita taxa ou bairro conhecido forjados pelo navegador. CEP geral sem bairro permite escolha explícita entre áreas cadastradas somente na cidade/UF atendida. O lojista confere o endereço ao aceitar.
- Se a consulta falhar, o fluxo informa o erro e não cria entrega gratuita. Retirada e lojas que usam área manual continuam independentes do ViaCEP. CEP não é verificação da localização física do comprador nem cálculo de distância. Documentação e restrição de uso massivo: [ViaCEP](https://viacep.com.br/).
- Validação local: 89 testes Node e build aprovados; navegador com Next real, banco local PGlite e consulta real ao CEP público de exemplo `01001-000` criou pedido COD simulado de R$ 31,50 (pack R$ 27 + frete R$ 4,50), salvou endereço/área e reservou 6 unidades. Conferência móvel sem overflow e sem erros/avisos no console observado. Produção, MP e e-mails não foram utilizados. Commit/push continuam a cargo do usuário.

## Conveniência e página de apresentação — 29/dez/2026

**Atualização após publicação:** o usuário aplicou a 017 e publicou o commit `2933388`. A estrutura da migração no Supabase correto e a aplicação pública foram conferidas em produção. Consulte [evidências e limites da validação](docs/VALIDACAO-PRODUCAO-2026-12-29.md); ciclo transacional de estoque/aceite, agendamento do cron e pagamentos reais continuam sem comprovação remota. A mensalidade permanece R$ 29,90 e o trial permanece 60 dias. O procedimento abaixo serve como referência para próximas instalações.

1. Confirmar o projeto Supabase **`kiljjvheasxinbzlguyd`** e as migrações anteriores. Executar `scripts/migrations/017-convenience-inventory.sql` no SQL Editor. Ela cria estoque/reservas, apresentações e aceite, sem ajustar saldos de produtos antigos ou alterar assinaturas. Os pedidos anteriores conservam o fluxo legado.
2. Conferir `inventory_stocks`, `inventory_reservations`, as colunas novas de `products`/`orders` e as funções `save_catalog_product` e `act_on_store_order`. A migração é transacional e reaplicável. Reservas são privadas e saldos só têm leitura do dono por RLS; as funções revalidam loja/acesso ou papel service_role.
3. Validar primeiro em ambiente de teste: criar uma apresentação unitária e um pack de seis vinculados ao mesmo saldo; criar pedido; aceitar/concluir; recusar outro pedido; conferir reserva, baixa e liberação. Pagamentos reais exigem validação separada e contas apropriadas. Não preencher estoques de lojas reais com dados simulados.
4. Configurar/verificar o agendador existente de `/api/cron`, com Bearer, para rodar com frequência compatível com as reservas (sugestão operacional: até cinco minutos). Os pedidos usam `expires_hours`; o cron libera pendentes vencidos. COD aceito e pagamentos aprovados não expiram como checkout abandonado. A vigência da preferência MP também é enviada explicitamente com `expires: true` e datas, conforme a [documentação do provedor](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/additional-settings/term-of-preference).
5. Depois do schema e dos testes, o usuário pode fazer commit/push para publicar pela Vercel. Conferir `/`, cadastro/login, editor de produto, vitrine e pedidos. `/` agora é a página comercial; o painel continua em `/dashboard` e as vitrines em `/loja/[slug]`.

Recusa de pedido pago ou aprovação tardia sinaliza `refund_required`; **o sistema não emite estorno automático**. Conferir e executar o estorno no provedor. Não marcar como resolvido apenas por recusar. Unidades digitadas livremente em pedidos manuais não movimentam estoque; selecionar produtos do catálogo preserva o vínculo e reserva o saldo.

Validação local desta entrega: testes Node e PostgreSQL WASM (PGlite), build e navegador com Next real + Supabase HTTP local simulado. O PostgreSQL WASM usa uma conexão: as tentativas agendadas no teste não substituem ensaio de contenção entre conexões num Postgres de homologação. Produção, notificações/e-mails e MP real não foram exercitados.

Em ausência explícita da migração, a vitrine conserva o catálogo legado; o editor informa ativação pendente e não promete salvar estoque. Erros de permissão/conexão continuam visíveis. Após habilitar saldos, não fazer rollback para uma aplicação antiga que ignore `product_id` e reservas sem antes planejar o atendimento dos pedidos em aberto.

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

> **Cron (lembrete/expiração):** este projeto não define agendamento no `vercel.json`. Mantenha o agendador externo existente e configure frequência compatível com as reservas (sugestão: até cinco minutos), após conferir os limites desse serviço. O endpoint `/api/cron` é protegido por `CRON_SECRET`.
>
> Envie `GET https://link2pay.vercel.app/api/cron` com o header
> `Authorization: Bearer SEU_CRON_SECRET`. A rota falha fechada se o segredo não estiver configurado.
>
> A documentação atual de Cron Jobs da Vercel permite execução diária no Hobby; isso não atende à frequência sugerida para reservas. A orientação antiga de que o Hobby não possui Cron Jobs estava incorreta. [Limites e funcionamento atuais](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs). Não há mudança de agendador nesta publicação.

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

## Navegação modular — reorganização de 7/dez/2026

**Usabilidade (8/dez/2026):** checklist do lojista em `/dashboard` usa o endpoint privado `/api/store/readiness` (loja derivada da sessão); aparência opcional ausente não impede o checklist essencial. Não exige migração adicional. O checkout público usa as mesmas APIs e migrações de catálogo/frete/cupons já documentadas. Carrinho persistente usa a chave `l2p_cart_<slug codificado>` no navegador, com validade de sete dias e dados mínimos; nenhum dado de contato/endereço é persistido. Testar recuperação após reload, isolamento entre lojas, retorno entre etapas, atualização de preço, cupom e pedido com entrega antes de publicar. `npm run test:usability` cobre os parsers e handlers relacionados; build e verificação de navegador continuam necessários.

Esta reorganização não cria migração. Após publicar, o Admin inicia na visão geral e encontra clientes em `/admin/lojistas`, implantação em `/admin/implantacoes`, assinaturas, relatórios e auditoria nos módulos próprios. Alterações de plano/acesso ficam na ficha do cliente. O lojista passa a usar menu lateral e configurações por seção; o token MP fica em `/settings/pagamentos`, horários/frete em `/settings/operacao` e logo/capa em `/settings/identidade`. Rotas antigas de catálogo, aparência, cupons, pedidos e checkout são preservadas. A migração 016 e o SMTP continuam sendo pré-requisitos do cadastro assistido abaixo, quando ainda não instalados.

Validar navegação desktop/celular, perfil de suporte sem opções de escrita, cadastro de produto/categoria e gravação independente de cada seção. Ver `docs/ARQUITETURA-PLATAFORMA.md`.

## Cadastro assistido e implantação pelo Admin (016 — antes do push)

**Incidente corrigido em produção em 7/dez/2026:** no projeto `kiljjvheasxinbzlguyd`, `subscription_events` (009) e `store_service_profiles` (016) não existiam. Isso explicava os 503 de `/api/admin/metrics` e `/api/admin/services`. Os campos de loja/pedido consultados pelas rotas e as tabelas administrativas da 008 estavam presentes. As migrações 009 e 016 foram aplicadas pelo SQL Editor no projeto correto, com sucesso e reload do schema (a 009 foi envolvida em transação com search_path public). Após recarregar, Network confirmou **200 nas duas APIs**, com indicadores e implantação renderizados. RLS ativo nas duas tabelas; `store_service_profiles` sem SELECT para anon/authenticated; função SECURITY INVOKER com EXECUTE permitido ao service_role e negado a anon/authenticated. Nenhum cliente, convite ou pagamento foi criado. Histórico anterior ao registro de eventos continua limitado ao backfill da 009.

Se esse estado ocorrer em outro ambiente, execute o conteúdo completo de `scripts/migrations/009-subscription-events.sql` e depois `scripts/migrations/016-managed-onboarding.sql`, após confirmar o projeto. A 009 cria o histórico e preenche eventos iniciais das lojas existentes (datas de assinatura do backfill são aproximadas); a 016 cria o perfil privado de implantação e a função de provisionamento restrita ao backend. Não enviar convites nem cadastrar clientes para testar essa ativação. Após executar, confira as tabelas abaixo e recarregue Visão geral, Assinaturas, Relatórios e Implantação no Admin; as APIs devem retornar 200. Publicar código sozinho não instala tabelas.

```sql
select r.name, to_regclass('public.' || r.name) is not null as present
from (values ('subscription_events'), ('store_service_profiles')) r(name);
```

As rotas distinguem ausência explícita dessas tabelas de falhas de permissão/conexão/coluna. Somente a ausência confirmada indica migração pendente; demais falhas continuam como indisponibilidade. Logs do servidor registram rota, tabela e código do banco, sem mensagem bruta, dados de cliente ou credenciais. Não contornar os 503 retornando indicadores zerados.

1. No projeto Supabase **`kiljjvheasxinbzlguyd`**, com 008/009 e os campos de loja das fases anteriores instalados, execute `scripts/migrations/016-managed-onboarding.sql`. A migração adiciona apenas `store_service_profiles` (privada, só service_role) e a RPC de provisionamento. Produtos/temas/cupons continuam dependendo de suas migrações anteriores. O código de gerenciamento não muda o proprietário de lojas existentes.
2. Confirme seu usuário **ativo com papel owner ou ops em `platform_admins`**. A RPC de cadastro exige a linha persistida; `ADMIN_EMAILS` sozinho não autoriza provisionar clientes.
3. Configure `NEXT_PUBLIC_URL` com o domínio público HTTPS e, no **Supabase Auth → URL Configuration**, o Site URL correto e a URL exata de redirect `https://link2pay.vercel.app/definir-senha` (ou seu domínio). Para desenvolvimento, permita separadamente `http://localhost:3000/definir-senha`.
4. Configure **SMTP do Supabase Auth** para envio a clientes reais. Os convites usam Supabase Auth, não `lib/email.ts`/Resend da aplicação. A credencial Resend da aplicação por si só não configura o SMTP do Supabase. Revise os templates Invite user e Reset password: preserve `{{ .ConfirmationURL }}` para o fluxo padrão. Templates personalizados também podem apontar para `/definir-senha?token_hash={{ .TokenHash }}&type=invite` ou `type=recovery` conforme o tipo, usando o domínio correto e sem expor esses links ao Admin. Consulte [convites](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [templates](https://supabase.com/docs/guides/auth/auth-email-templates) e [redirects](https://supabase.com/docs/guides/auth/redirect-urls).
5. Faça deploy. Em ambiente de teste, use **Admin → Cadastrar lojista**, confira que o convite ainda não foi enviado, prepare catálogo/dados/aparência/cupons e finalize em **Implantação → Enviar convite e entregar loja**. Verifique o e-mail em uma conta de teste, abertura do link, senha, login na loja correta, reenvio, expiração e isolamento entre duas lojas. Não usar clientes reais para testes automáticos.

O cadastro cria Auth e depois executa uma transação para loja + serviço + trial + auditoria. Falha de banco compensa apenas a conta recém-criada. Falha de SMTP preserva a loja em preparação; o operador pode tentar o envio novamente. E-mail já cadastrado não é reaproveitado nem tem acesso redefinido pelo cadastro. Registros de implantação/suporte são valores comerciais informativos, cobrados à parte; não mudam assinatura nem métricas de receita do sistema.

Validação local: `npm run test:admin-managed`, suítes de comércio/cupons/segurança/aparência e `npm run build`. A implementação foi exercitada com Next real e Supabase HTTP simulado, e a migração com PostgreSQL local em memória (incluindo transação e permissões). Isso não comprova aplicação na instância remota, configuração do SMTP, recebimento real de convite ou deploy na Vercel.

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
