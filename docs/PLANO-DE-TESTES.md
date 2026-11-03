# Plano de Testes — Link2Pay (3 dias)

> Objetivo: exercitar **todos** os fluxos da plataforma antes de tratar como estável.
> Marque `[x]` ao passar. Anote bug ao lado de qualquer `[ ]` que falhar.
> Legenda de ambiente: **PROD** = `link2pay.vercel.app` · **MP** = use *usuários de teste* do Mercado Pago (nunca a conta dona do token pra pagar — autopagamento trava).

---

## Pré-requisitos (fazer antes do Dia 1)
- [ ] 2 contas de e-mail (uma vira **lojista**, outra **cliente**).
- [ ] 1 par de **usuários de teste MP** (vendedor + comprador) + cartões de teste MP.
- [ ] Confirmar variáveis no Vercel: `PLATFORM_MP_ACCESS_TOKEN`, `ENCRYPTION_KEY`, `ADMIN_EMAILS` (com seu e-mail), `CRON_SECRET`, `NEXT_PUBLIC_URL`.
- [ ] Saber se `RESEND_API_KEY` + `EMAIL_FROM` estão configurados (se não, e-mails falham em silêncio — anotar como "esperado").

---

## DIA 1 — Conta, acesso e cardápio

### 1. Signup / Auth
- [ ] `/signup`: criar conta nova. Botão "Ver a documentação" abre `/documentacao`.
- [ ] Redireciona pra `/onboarding` (conta sem loja).
- [ ] `/login`: logout e login de novo funcionam.
- [ ] Tentar acessar `/dashboard` deslogado → manda pro login (middleware).

### 2. Onboarding
- [ ] Criar loja: nome, slug, WhatsApp, **segmento** (testar food / moda / serviços / outros).
- [ ] Colar **token MP** da loja → salva (criptografado).
- [ ] Confere trial: `plan='pro'`, `pro_until` ≈ hoje + 60 dias.
- [ ] Cai no `/dashboard` com acesso ativo.

### 3. Cardápio / Catálogo
- [ ] `/products`: criar **categoria** (nome, ordem).
- [ ] Criar **produto** com foto (upload no bucket), descrição, preço, categoria.
- [ ] Marcar produto como **esgotado** e desmarcar.
- [ ] Editar produto; reordenar; excluir.
- [ ] Verificar que os **textos do painel mudam conforme o segmento** escolhido.
- [ ] Categoria com produtos: excluir categoria → produtos ficam sem categoria (não apagam).

### 4. Configurações / Identidade
- [ ] `/settings`: editar **slug** da vitrine (testar slug já em uso → deve recusar).
- [ ] Subir **logo**, **capa**, definir **cor de destaque**.
- [ ] Toggles: self-service, pagar na entrega, valor aberto (ligar/desligar).
- [ ] Atualizar WhatsApp e e-mail de notificação.

---

## DIA 2 — Vitrine, pedidos e pagamento (o coração do produto)

### 5. Vitrine pública `/loja/[slug]`
- [ ] Abrir **deslogado / aba anônima**. Logo, capa e cor aparecem.
- [ ] Produtos agrupados por categoria; **busca** filtra.
- [ ] Produto esgotado aparece marcado e não entra no carrinho.

### 6. Pedido manual (lojista)
- [ ] `/new-order`: montar pedido, aplicar **desconto**, gerar link.
- [ ] Confere preferência MP criada; link/QR abre o checkout.
- [ ] Pedido aparece em `/orders` como `pending`.

### 7. Self-service / carrinho (cliente na vitrine)
- [ ] Cliente monta carrinho → checkout.
- [ ] Escolher **entrega** (pede endereço) e, em outro pedido, **retirada**.
- [ ] Preencher nome, contato, **observações**.
- [ ] **Pagar online** (Pix/cartão de teste MP) → conclui.
- [ ] Novo pedido escolhendo **"pagar na entrega"** → entra como `pending`, sem link MP.
- [ ] **Valor aberto**: botão na vitrine → digitar valor → gera pagamento.
- [ ] Cada pedido cai no painel do lojista (`/orders`) com a origem certa (manual/selfservice/open_amount).
- [ ] Lojista recebe e-mail "novo pedido" com dados de entrega (se Resend ligado).

### 8. Webhook de pagamento
- [ ] Pagar um pedido online com comprador de teste MP.
- [ ] Webhook marca pedido como **`paid`** (identifica a loja por `?store=ID`).
- [ ] Lojista recebe e-mail de confirmação; cliente recebe recibo (se Resend ligado).
- [ ] Página pública do pedido `/p/[id]` mostra status pago + recibo + QR.

### 9. Avisar cliente
- [ ] No pedido pago, bloco "Avisar cliente": testar presets via **wa.me** e via **e-mail**.

---

## DIA 3 — Assinatura, admin, cron, bordas

### 10. Assinatura / billing
- [ ] `/assinatura`: mostra status do acesso e dias restantes do trial.
- [ ] **Assinar recorrente** (`/api/billing/subscribe`) com usuário de teste MP → preapproval criado.
- [ ] **Pagar avulso** (`/api/billing/pay-once`) → Checkout Pro abre.
- [ ] Simular confirmação → `/api/billing/webhook` dá `extendAccess` (+31d em `pro_until`).

### 11. Bloqueio por acesso expirado
- [ ] No Supabase, setar `pro_until` pra ontem numa loja de teste.
- [ ] Logar com ela: tudo redireciona pra `/assinatura`; só ela abre.
- [ ] Vitrine dessa loja cai pra **lista simples** (sem foto/descrição/categoria) — sem apagar dados.
- [ ] `/api/create-link` e checkout público **recusam** (sem acesso).
- [ ] Voltar `pro_until` pro futuro → tudo libera de novo.

### 12. Admin da plataforma
- [ ] Logado como **admin** (`ADMIN_EMAILS`): link "Admin" aparece no dashboard.
- [ ] Logado como **lojista comum**: link Admin **não** aparece; `/admin` e `/api/admin/*` dão 403.
- [ ] `/admin`: listar lojas, mudar plano, **suspender** e reativar uma loja.
- [ ] Loja suspensa perde acesso (mesmo com `pro_until` futuro).
- [ ] Admin removido (`active=false`) continua bloqueado mesmo se o email ainda estiver em `ADMIN_EMAILS`.

### 13. Cron
- [ ] Chamar `/api/cron` com `Authorization: Bearer CRON_SECRET` → expira pedidos vencidos e dispara lembretes.
- [ ] Chamar sem `CRON_SECRET` configurado → `503`, sem consultar ou alterar dados.
- [ ] Chamar sem header ou com segredo errado → `401`.

### 14. Global / bordas
- [ ] Rodapé "Techvel Consulting" presente nas páginas da plataforma.
- [ ] Botão flutuante de suporte WhatsApp aparece **fora** de `/loja` e `/p`, e **some** dentro deles.
- [ ] Link "Reportar um erro" abre WhatsApp.
- [ ] `/documentacao` abre **pública** (deslogado).
- [ ] Mobile: abrir vitrine + checkout no celular (layout, carrinho, pagamento).
- [ ] Recarregar vitrine/checkout não mostra catálogo vazio (cache — `force-dynamic`).

---

## Registro de bugs encontrados
| # | Fluxo / passo | O que esperava | O que aconteceu | Gravidade |
|---|---------------|----------------|-----------------|-----------|
|   |               |                |                 |           |

---

### Pitfalls a lembrar (do projeto)
- **MP venda:** não pague com a mesma conta dona do token (autopagamento trava).
- **MP billing:** token da plataforma é separado; webhook de assinatura vem pelo `notification_url`, não pelo painel do MP.
- **E-mails:** sem `RESEND_API_KEY` + domínio verificado, envio falha em silêncio — pedido/pagamento seguem normais.
- **Pedido "pague na entrega":** fica `pending` (sem webhook) — fechar ciclo é Fase 7, então não trate como bug agora.
- **Vercel free:** sem Cron nativo → o `/api/cron` precisa de agendador externo.
