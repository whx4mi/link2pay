# Link2Pay — Roadmap

Decisões de base: **Supabase Auth** · **token MP colado por lojista (criptografado)** · **sem taxa por venda, mensalidade fixa**.

**Princípio de arquitetura:** **núcleo de comércio único (igual para todos os verticais) + módulos por segmento, construídos sob demanda.** Evitar construir módulos de nicho especulativamente — o seletor de segmento dá o sinal de para onde investir.

> **Nota de numeração:** os commits usaram `8.1`–`8.3` para o **Console Admin** (painel do operador da plataforma). Isso ocupou o número que o roadmap antigo reservava para "Outros verticais". Para bater com o código, **Fase 8 = Console Admin (entregue)**; os verticais adicionais viraram **Fase 9** e crescimento/retenção virou **Fase 10**.

---

## 💳 Modelo de monetização (decisão atual)

Substitui o antigo Free/Pro por **preço único de acesso + teste grátis**:

- **Preço fixo: R$ 29,90/mês**, acesso a **todas as funcionalidades** (sem feature-gating; quem está com acesso ativo tem tudo).
- **Teste grátis de 60 dias** ao criar a loja (extensível via `/admin`).
- Ao fim do teste: **cobrança recorrente** é o caminho principal (MP Assinaturas — **Pix Automático/cartão**, débito sem exigir cartão), com **fallback de bloqueio + pagamento avulso** (Pix/cartão) para reativar.
- **Sem taxa por venda** — o dinheiro das vendas continua caindo direto na conta do lojista.
- **Limites por segmento** (ex.: nº de itens no cardápio de food) ficam para quando fizerem sentido; hoje produtos são ilimitados.

**Mapa técnico:** reaproveita `plan`/`pro_until`/`suspended` — trial = `plan='pro'` com `pro_until = hoje+60d`; acesso expira quando `pro_until` passa. Sem migração para o modelo base.

**✅ Fase 1 (entregue):** trial de 60 dias no onboarding · bloqueio de acesso expirado (middleware → `/assinatura`) · `create-link` bloqueia sem acesso · tela `/assinatura` (status + preço) · banner de contagem no dashboard · trava de cardápio na vitrine quando sem acesso.
**✅ Fase 2 (entregue, validado/OK):** `lib/billing.ts` + rotas `/api/billing/subscribe` (assinatura recorrente — Pix Automático/cartão), `/api/billing/pay-once` (avulso) e `/api/billing/webhook` (renova o acesso) · coluna `stores.mp_subscription_id`. **Requer no Vercel:** `PLATFORM_MP_ACCESS_TOKEN` (e opcional `MP_WEBHOOK_SECRET`). Cobrança confirmada por André (jun/2026).

> Desde a Fase 8.3, cada evento de acesso (trial, assinou, renovou, avulso, expirou, cancelou, suspendeu, grant/revoke admin) grava em **`subscription_events`** — é essa trilha que alimenta MRR/churn/conversão no console (ver Fase 8). O webhook de billing e o cron passaram a emitir esses eventos.

> O feature-gating Free/Pro (categorias/fotos só Pro) fica **superado** por este modelo: com acesso ativo, tudo é liberado.

### ⏭️ Próximos passos do billing (pendências)
- **Gestão da assinatura:** cancelar/pausar pelo painel; refletir `preapproval` cancelado (parar de renovar; deixar expirar no `pro_until`).
- **Sincronizar ciclo real:** hoje cada pagamento aprovado soma +31 dias; avaliar usar a data real da próxima cobrança do MP.
- **Validação de origem:** ativar `MP_WEBHOOK_SECRET` após testar.
- **Lembretes:** e-mail/aviso D-7 e D-1 antes de expirar o trial/assinatura (o console já tem a lista "trials vencendo em 7/14 dias" pronta para acionar).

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
Tabela `categories` + RLS · produto rico (`description`, `image_url`, `category_id`, `sort_order`, `sold_out`) · Supabase Storage (`product-images`) · painel `/products` com categorias/foto/descrição/esgotado · vitrine reorganizada por categoria, com fotos, descrição e busca.

**Aviso ao cliente (wa.me + email)**
No detalhe do pedido pago: presets de status (confirmado / em preparo / saiu para entrega / pronto para retirada) com botões WhatsApp (`wa.me`) e email (`mailto`) pré-preenchidos. Sem custo e sem risco de ban (não usa API não oficial).

**Fase 6 — Núcleo de comércio self-service**
Seletor de segmento (`stores.segment`, onboarding + settings; textos do painel e da vitrine adaptam ao nicho) · identidade da vitrine (logo, capa, cor de destaque) · **carrinho self-service** na vitrine + checkout (entrega/retirada, endereço, observações) → **pagar online (Pix/cartão)** ou **pagar na entrega** · **link de valor aberto** · helper `lib/checkout.ts` (`createStoreOrder`) + `/api/public/checkout` · **notificação de novo pedido ao lojista** (`sendNewOrderEmail`) + dados de entrega nos e-mails. Novas colunas — stores: `segment`, `logo_url`, `cover_url`, `accent_color`, `selfservice_enabled`, `pay_on_delivery_enabled`, `open_amount_enabled`, `open_amount_label`; orders: `fulfillment`, `address`, `notes`, `pay_on_delivery`, `source`.

**Documentação & institucional**
Página pública `/documentacao` (guia do lojista: criar conta → conectar MP → cadastrar produtos) · rodapé global **"Techvel Consulting"** + botão flutuante de suporte WhatsApp (some em `/loja` e `/p`) + link **"Reportar um erro"** (`components/SiteChrome.tsx`) · botão de documentação no `/signup` · remetente de e-mail via `EMAIL_FROM` (ver `docs/RESEND-SETUP.md`).

**Fase 7.1 — Núcleo do delivery (fecha o ciclo do "pague na entrega")**
Separa **pagamento** (`orders.status`) de **entrega** (`orders.delivery_status`, novo). Migração `010-delivery-core.sql`: adiciona a `orders` → `delivery_status` (máquina de estados de 8 valores, default `recebido`), `delivered_at`, `delivered_by` (`cliente`|`lojista`), `pay_method` (`pix`|`cartao`|`dinheiro`), `change_for` (troco); cria a tabela **`order_events`** (histórico/timeline, RLS por dono + escrita via service_role); e amplia o check de `stores.segment` para incluir **`conveniencia`**. Peças:
- **`lib/orderEvents.ts`** — máquina de estados (duas cadeias: entrega × retirada), `setDeliveryStatus()` que avança o status, carimba `delivered_at/by` no estado terminal e **fecha o pagamento** (`status='paid'`) dos pedidos "pague na entrega" ao serem entregues, gravando `order_events`.
- **Painel de despacho** `/dashboard/entregas` — lista as entregas ativas × concluídas, avança status um passo por vez, cancela, mostra forma de pgto + troco/endereço/obs (link "Entregas" no menu do dashboard).
- **`/p/[id]`** — timeline (checkmarks) + botão grande **"Recebi meu pedido ✓"** (`/api/public/order/[id]/confirm`) que confirma a entrega e fecha o pagamento se for pague-na-entrega.
- **Checkout** — captura da **forma de pagamento na entrega** + **troco para R$ X** (só dinheiro), na vitrine e em `/api/public/checkout`.
- **Rotas:** `/api/orders/[id]/delivery` (POST, lojista avança/define status); `/api/public/order/[id]` (GET público de rastreio) e `/api/public/order/[id]/confirm` (POST público "recebi").

**Fase 8 — Console Admin (painel do operador da plataforma) · 8.1 → 8.3**
Painel separado (`/admin/*`) para o André (+ equipe) operarem o Link2Pay e seus lojistas. Migração `008-admin-console.sql` + `009-subscription-events.sql`.
- **8.1 — Fundação:** tabela **`platform_admins`** (papéis `owner`/`ops`/`suporte`) vira a fonte de verdade de quem é admin — `ADMIN_EMAILS` fica só como **bootstrap** do 1º admin. Tabelas `store_notes` (notas internas) e `admin_audit_log` (auditoria de toda ação sensível). Helpers `lib/admin.ts` (`getAdminUser`/`hasRole`) e `lib/adminAudit.ts` (`logAdmin`). Middleware trava `/admin/*` (admin sim/não) e cada `/api/admin/*` revalida papel.
- **8.2 — Ficha & métricas:** `/admin` (visão geral: MRR-herói, blocos de negócio + saúde do produto, mini-gráfico de 6 meses, trials vencendo, top lojistas, lista de lojistas com ações inline de grant/revoke/suspender/definir validade) · `/admin/lojistas/[id]` (ficha: dados, notas internas, timeline da assinatura, histórico administrativo, pedidos) · `GET /api/admin/metrics`.
- **8.3 — Métricas precisas:** tabela **`subscription_events`** (log append-only de 10 tipos de evento) dá lastro real a **MRR/churn/conversão** (em vez de heurística). Backfill idempotente; billing-webhook e cron passam a emitir eventos; timeline da assinatura na ficha.
- **Export CSV** (`/api/admin/export`: lojistas / pedidos / mensalidades) + **gestão de equipe de admins** (`/admin/equipe`, `/api/admin/admins`, add/remover — owner-only).
- **"Ver como lojista"** (`/admin/lojistas/[id]/ver`) — espelho **somente leitura** da vitrine/catálogo/pedidos do lojista (via service_role, nunca expõe o token MP), auditado (`impersonate_view`).

---

## 🔜 Próximas atualizações

### Fase 7 — restante do módulo Food/Delivery (sob demanda)

**7.2 — Conveniência/Distribuidora**
- Segmento `conveniencia` já existe no banco; falta a UI aproveitá-lo (hoje `SEGMENTS` em `lib/store.ts` ainda não lista `conveniencia`).
- **Horário de funcionamento** por dia/faixas (`stores.business_hours`) + selo Aberto/Fechado na vitrine + bloqueio de checkout fora do horário.
- **Recompra em 1 toque** ("Pedir de novo").
- **Notificação ativa por mudança de status** (WhatsApp/e-mail) — hoje o cliente só vê o novo status ao reabrir `/p/[id]`; não há push.

**7.3 — Entregadores + EntregaRápida**
- Tabela `drivers` + `orders.driver_id`, toggle `stores.uses_drivers`.
- Ponte com o EntregaRápida: POST de ida ao entrar em `saiu_entrega` + `/api/delivery/webhook` de volta (`orders.ext_delivery_ref`).
- **Frete** (`delivery_fee`/`delivery_zones`) — adiado desde o início; somar no `total` e na preferência MP (`lib/checkout.ts`) quando definido.

### Fase 9 — Outros verticais (só com demanda validada)
Não construir no escuro. O seletor de segmento indica a prioridade.
- **Roupas/acessórios:** variação tamanho/cor + controle de estoque.
- **Serviços/salão:** sinal de agendamento (integra **AgendaOnline**).

### Fase 10 — Crescimento & retenção (cross-vertical)
- **Cupons / promoções** e **combos**.
- **Relatórios exportáveis para o lojista** (CSV/PDF) — o export CSV atual é **do console admin**, não do painel do lojista.
- **Múltiplos usuários por loja (equipe do lojista)** — a gestão de equipe atual é de **admins da plataforma**, não de operadores por loja.
- **Notificação WhatsApp oficial** (Cloud API da Meta) — upgrade do aviso manual, sem risco de ban.
- **PWA instalável** para o lojista.

### Console Admin — pendências (evoluções do que foi entregue)
- **Gate por papel no middleware:** hoje o middleware só checa admin ativo (sim/não); o papel (`owner`/`ops`/`suporte`) é validado apenas na camada de API. "Ver como lojista" não tem gate de papel (qualquer admin ativo abre — mitigado por ser read-only).
- **Ações de plano na ficha:** grant/revoke/suspender/definir validade só existem na **lista** `/admin`, não na ficha do lojista.
- **Métricas:** `range` é fixo (ignora `?range=`); faltam ARPU/LTV e render de `adocao`/`bySource` (calculados na API, não exibidos). Sem Chart.js (mini-barras em CSS) nem relatório mensal além dos 3 CSVs.
- **Seed do 1º admin** é manual (INSERT comentado na migração 008) — garantir o bootstrap via `ADMIN_EMAILS` até a UI de equipe existir.

---

## 🛠️ Dívidas técnicas (contínuo)

- **Configurar Resend em produção:** verificar domínio próprio + definir `EMAIL_FROM` (hoje cai no remetente de teste `onboarding@resend.dev`). Guia em `docs/RESEND-SETUP.md`.
- **Atualizar `next` para patch `14.2.x`** (correção de segurança) — fazer já.
- **Auto-refresh** do status na página pública do pedido (sem recarregar) — casa com a notificação ativa da 7.2.
- **Timeline em `/p/[id]`:** o array `order_events` é buscado mas a timeline é desenhada só pela posição do `delivery_status`; os eventos individuais (com horário) não são renderizados — dado morto no client.
- **Fontes de verdade duplicadas:** painel de despacho e páginas pública/lojista redeclaram cadeias/labels de status inline em vez de importar de `lib/orderEvents.ts` (`STATUS_LABEL`/`chainFor`) — risco de divergência.
- **Testes automatizados:** atualizar E2E pro modelo de assinatura e cobrir **checkout público/self-service** (`/api/public/checkout`), o **ciclo de delivery** (`setDeliveryStatus`, confirm público) e o **console admin** — crítico por mexer com dinheiro e acesso.
- **Apagar a pasta-lixo `{app`** (já ignorada no git).

---

## ❌ Cortado / adiado (e por quê)

- **Frete por zona/raio** → adiado desde a Fase 7 (definir o modelo antes); `delivery_fee` fica 0 e não entra no `total`.
- **App/login de motoboy dentro do Link2Pay** → não construir; entrega é do **EntregaRápida** via ponte (Fase 7.3).
- **Construir 3 verticais de uma vez** → risco de espalhar esforço; vira sob demanda (Fase 9).
- **Comanda de mesa com QR** → nicho estreito (food dine-in); backlog.
- **OAuth + split de pagamento** → conflita com o modelo de mensalidade fixa (já descartado na Fase 5).
- **Impersonação por cookie de sessão** (proposta na spec do console) → entregue como **espelho read-only** (`/admin/lojistas/[id]/ver`), sem troca de sessão nem cookie — mais simples e sem risco de agir como o lojista.

> Detalhe granular do cardápio food permanece em `ROADMAP-cardapio.md` (Fases A–E originais). Specs de fase em `docs/ADMIN-CONSOLE.md` e `docs/FASE-7-DELIVERY.md`. Este arquivo é o roadmap mestre.
