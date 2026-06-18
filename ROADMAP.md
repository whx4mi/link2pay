# Link2Pay — Roadmap

Decisões de base: **Supabase Auth** · **token MP colado por lojista (criptografado)** · **sem taxa por venda, mensalidade fixa**.

**Princípio de arquitetura:** **núcleo de comércio único (igual para todos os verticais) + módulos por segmento, construídos sob demanda.** Evitar construir módulos de nicho especulativamente — o seletor de segmento dá o sinal de para onde investir.

---

## 💳 Modelo de monetização (decisão atual)

Substitui o antigo Free/Pro por **preço único de acesso + teste grátis**:

- **Preço fixo: R$ 29,90/mês**, acesso a **todas as funcionalidades** (sem feature-gating; quem está com acesso ativo tem tudo).
- **Teste grátis de 60 dias** ao criar a loja (extensível para 75 via `/admin`).
- Ao fim do teste: **cobrança recorrente** é o caminho principal (MP Assinaturas — **Pix Automático/cartão**, débito sem exigir cartão), com **fallback de bloqueio + pagamento avulso** (Pix/cartão) para reativar.
- **Sem taxa por venda** — o dinheiro das vendas continua caindo direto na conta do lojista.
- **Limites por segmento** (ex.: nº de itens no cardápio de food) ficam para quando existir `stores.segment`; hoje produtos são ilimitados.

**Mapa técnico:** reaproveita `plan`/`pro_until`/`suspended` — trial = `plan='pro'` com `pro_until = hoje+60d`; acesso expira quando `pro_until` passa. Sem migração.

**✅ Fase 1 (entregue):** trial de 60 dias no onboarding · bloqueio de acesso expirado (middleware → `/assinatura`) · `create-link` bloqueia sem acesso · tela `/assinatura` (status + preço) · banner de contagem no dashboard · trava de cardápio na vitrine quando sem acesso.
**✅ Fase 2 (entregue, validado/OK):** `lib/billing.ts` + rotas `/api/billing/subscribe` (assinatura recorrente — Pix Automático/cartão), `/api/billing/pay-once` (avulso) e `/api/billing/webhook` (renova o acesso) · coluna `stores.mp_subscription_id`. **Requer no Vercel:** `PLATFORM_MP_ACCESS_TOKEN` (e opcional `MP_WEBHOOK_SECRET`). Cobrança confirmada por André (jun/2026).

> O feature-gating Free/Pro (categorias/fotos só Pro) fica **superado** por este modelo: com acesso ativo, tudo é liberado. O código de gating continua válido — muda só a condição (acesso ativo em vez de plano).

### ⏭️ Próximos passos do billing (pendências)
- **Gestão da assinatura:** cancelar/pausar pelo painel; refletir `preapproval` cancelado (parar de renovar; deixar expirar no `pro_until`).
- **Sincronizar ciclo real:** hoje cada pagamento aprovado soma +31 dias; avaliar usar a data real da próxima cobrança do MP.
- **Validação de origem:** ativar `MP_WEBHOOK_SECRET` após testar.
- **Lembretes:** e-mail/aviso D-7 e D-1 antes de expirar o trial/assinatura (pode usar o `/api/cron`).

---

## ✅ Entregue

**Fase 1 — Fundação multi-lojista**
Supabase Auth · tabelas `stores`/`products` com RLS · `orders.store_id` · onboarding (criar loja + colar token MP criptografado) · `create-link` e `webhook` usando o token de cada loja.

**Fase 2 — Catálogo de produtos**
CRUD de produtos (`/products`) e seleção no novo pedido.

**Fase 3 — QR Code + recibo + página pública**
QR Code do link · página pública do pedido (`/p/[id]`) · recibo automático por email pro cliente.

**Fase 4 — Operação & retenção**
Cron (expira vencidos + lembrete de link não pago) · tela de configurações · dashboard de vendas (faturamento, ticket médio, conversão, gráfico 6 meses).

**Fase 5 — Planos & vitrine**
Plano Free/Pro (10 links/mês no Free) · vitrine pública por loja (`/loja/[slug]`) · slug por loja. OAuth+split descartado (conflita com mensalidade fixa).

**Fase A (cardápio) — Cardápio estruturado**
Tabela `categories` + RLS · produto rico (`description`, `image_url`, `category_id`, `sort_order`, `sold_out`) · Supabase Storage (`product-images`) · painel `/products` com categorias/foto/descrição/esgotado · vitrine reorganizada por categoria, com fotos, descrição e busca. **Gating: categorias/fotos = Pro.**

**Aviso ao cliente (wa.me + email)**
No detalhe do pedido pago: presets de status (confirmado / em preparo / saiu para entrega / pronto para retirada) com botões WhatsApp (`wa.me`) e email (`mailto`) pré-preenchidos. Sem custo e sem risco de ban (não usa API não oficial).

**Fase 6 — Núcleo de comércio self-service (entregue, no ar)**
Seletor de segmento (`stores.segment`, onboarding + settings; textos do painel e da vitrine adaptam ao nicho) · identidade da vitrine (logo, capa, cor de destaque) · **carrinho self-service** na vitrine + checkout (entrega/retirada, endereço, observações) → **pagar online (Pix/cartão)** ou **pagar na entrega** · **link de valor aberto** · helper `lib/checkout.ts` (`createStoreOrder`) + `/api/public/checkout` · **notificação de novo pedido ao lojista** (`sendNewOrderEmail`) + dados de entrega nos e-mails. Novas colunas — stores: `segment`, `logo_url`, `cover_url`, `accent_color`, `selfservice_enabled`, `pay_on_delivery_enabled`, `open_amount_enabled`, `open_amount_label`; orders: `fulfillment`, `address`, `notes`, `pay_on_delivery`, `source`.

**Documentação & institucional (entregue)**
Página pública `/documentacao` (guia do lojista: criar conta → conectar MP → cadastrar produtos) · rodapé global **"Techvel Consulting"** + botão flutuante de suporte WhatsApp (some em `/loja` e `/p`) + link **"Reportar um erro"** (`components/SiteChrome.tsx`) · botão de documentação no `/signup` · remetente de e-mail via `EMAIL_FROM` (ver `docs/RESEND-SETUP.md`).

---

## 🔜 Próximas atualizações

### Fase 7 — Módulo Food/Delivery (Pro · sob demanda)
Construir quando houver lojista food ativo. Liberado no Pro para lojas com `segment = food`.

- **Variações e complementos** (engine genérico de opções: "escolha 1", "até N", obrigatório/opcional) — base reaproveitável por outros verticais.
- **Pizza meio a meio** (só com cliente pizzaria).
- **Taxa de entrega** (fixa ou por bairro/raio) e **pedido mínimo**.
- **Horário de funcionamento** (aberto/fechado) e **pausar loja**.
- **Status do pedido** persistido (recebido → preparo → saiu → entregue) — evolução do aviso manual já entregue. **Fecha o ciclo do "pague na entrega"** (hoje esses pedidos ficam `pending` para sempre, sem evento de pagamento).
- **Painel de pedidos ao vivo** (KDS simples; versão pesada só com volume).
- **Integração EntregaRápida** — montar rota a partir dos pedidos.

### Fase 8 — Outros verticais (só com demanda validada)
Não construir no escuro. O seletor de segmento indica a prioridade.

- **Roupas/acessórios:** variação tamanho/cor + controle de estoque.
- **Serviços/salão:** sinal de agendamento (integra **AgendaOnline**).

### Fase 9 — Crescimento & retenção (cross-vertical)
- **Cupons / promoções** e **combos**.
- **Relatórios exportáveis** (CSV/PDF) — recurso Pro.
- **Múltiplos usuários por loja** (equipe).
- **Notificação WhatsApp oficial** (Cloud API da Meta) — upgrade automático do aviso manual, sem risco de ban.
- **Cobrança recorrente / assinatura** — avaliar demanda antes (complexo: preapproval MP).
- **PWA instalável** para o lojista.

---

## 🛠️ Dívidas técnicas (contínuo)

- **Configurar Resend em produção:** verificar domínio próprio + definir `EMAIL_FROM` (hoje cai no remetente de teste `onboarding@resend.dev`). Guia em `docs/RESEND-SETUP.md`.
- **Atualizar `next` para patch `14.2.x`** (correção de segurança) — fazer já.
- **Auto-refresh** do status na página pública do pedido (sem recarregar).
- **Apagar a pasta-lixo `{app`** (já ignorada no git).
- **Testes automatizados:** atualizar E2E pro modelo de assinatura e cobrir o **checkout público/self-service** (`/api/public/checkout`) — crítico por mexer com dinheiro.

---

## ❌ Cortado / adiado (e por quê)

- **Cobrança recorrente** como prioridade → outro modelo de cobrança, complexo; só sob demanda (movido pra Fase 9).
- **Construir 3 verticais de uma vez** → risco de espalhar esforço; vira sob demanda (Fase 8).
- **Comanda de mesa com QR** → nicho estreito (food dine-in); backlog.
- **OAuth + split de pagamento** → conflita com o modelo de mensalidade fixa (já descartado na Fase 5).

> Detalhe granular do cardápio food permanece em `ROADMAP-cardapio.md` (Fases A–E originais). Este arquivo é o roadmap mestre.
