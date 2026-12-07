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
- [ ] Criar loja: nome, slug, WhatsApp, **segmento** (testar food / conveniência / moda / serviços / outros).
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
- [ ] Em banco de teste com migração `010` aplicada, escolher **Conveniência / Distribuidora**, salvar e recarregar: a opção continua selecionada. Repetir com os demais segmentos.
- [ ] Em `/products`, conferir título **Catálogo de conveniência** e exemplos de bebidas, gelo e petiscos; na vitrine com mais de 3 produtos, conferir a busca específica e o selo **esgotado**. Na ficha e no espelho admin, conferir o nome legível do segmento.
- [ ] `POST /api/store` autenticado com segmento desconhecido ou `null` retorna `400`; omitir `segment` em uma atualização preserva o valor salvo.
- [ ] `/settings`: editar **slug** da vitrine (testar slug já em uso → deve recusar).
- [ ] Ao editar slug, o link em "Sua vitrine pública" conserva o endereço salvo; apenas "Ficará" usa o rascunho. Em erro ao salvar, não divulgar link novo. Em sucesso, recarregar conserva o novo slug.
- [ ] Banco de teste sem `013`: vitrine/pedido/checkout legado funcionam; configuração de áreas mostra ativação pendente. Erros reais de banco/credenciais retornam 503; loja ausente/suspensa continua 404.
- [ ] Subir **logo**, **capa**, definir **cor de destaque**.
- [ ] Toggles: self-service, pagar na entrega, valor aberto (ligar/desligar).
- [ ] Atualizar WhatsApp e e-mail de notificação.

---

## DIA 2 — Vitrine, pedidos e pagamento (o coração do produto)

### 5. Vitrine pública `/loja/[slug]`
- [ ] Atalhos de categoria + busca funcionam juntos; "Todos" limpa somente o filtro de categoria. Testar produtos sem categoria e categorias vazias.
- [ ] Repetir último pedido com um item esgotado, um removido e um preço alterado: só disponíveis entram, os avisos aparecem e o novo total usa o preço atual. Histórico antigo e armazenamento inválido não quebram a página.
- [ ] Abrir **deslogado / aba anônima**. Logo, capa e cor aparecem.
- [ ] Produtos agrupados por categoria; **busca** filtra.
- [ ] Produto esgotado aparece marcado e não entra no carrinho.

### 6. Pedido manual (lojista)
- [ ] `/new-order`: montar pedido, aplicar **desconto**, gerar link.
- [ ] Confere preferência MP criada; link/QR abre o checkout.
- [ ] Pedido aparece em `/orders` como `pending`.

### 7. Self-service / carrinho (cliente na vitrine)
- [ ] Com migração `013` aplicada em banco de teste, configurar área Centro (R$ 4,50), mínimo R$ 20 e prazo 20–45 min. Salvar/reabrir configurações conserva os valores; nomes de áreas repetidos, taxa negativa e prazo incoerente são rejeitados.
- [ ] Entrega exige área válida e endereço; R$ 20 de produtos + R$ 4,50 = R$ 24,50. A taxa não completa o pedido mínimo. Retirada fica sem taxa e sem mínimo de entrega.
- [ ] Alterar preço/taxa com checkout aberto: resposta `409` não cria pedido nem cobrança e o carrinho é atualizado para revisão. Taxa enviada manualmente pelo cliente é ignorada; o servidor calcula pela configuração atual.
- [ ] Conferir taxa/área/prazo no despacho, detalhe público/lojista e e-mails. Alterar configuração depois de criar o pedido não altera o pedido anterior.
- [ ] Checkout online de teste: soma dos itens enviados ao MP (incluindo taxa) coincide em centavos com `orders.total`, também em pedido manual com desconto/quantidades. Não usar produção para testes que criam/apagam dados.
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
- [ ] `/p/[id]` atualiza sem recarregar a cada 15s; pausa ao ocultar a página e retoma ao voltar. Após entrega final + pagamento final, para de consultar automaticamente.
- [ ] Erro temporário no endpoint conserva o último status, mostra aviso e tenta novamente; erro no botão de recebimento não mostra conclusão falsa. Evento sem horário não ganha horário inventado.
- [ ] Confirmação do cliente conclui apenas entrega/retirada; COD continua pendente até liquidação autenticada pelo lojista. Histórico mostra horários de São Paulo e autoria dos eventos.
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
- [ ] Rodapé "Techvel Consulting" presente nas páginas da plataforma e ausente nas vitrines. Vitrine usa o nome da loja; personalização completa do pedido/e-mails ainda é etapa futura.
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
