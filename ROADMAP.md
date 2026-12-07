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
- **Entregue em código:** segmento `conveniencia` no cadastro, configurações e API, com lista compartilhada em `lib/segments.ts`; textos específicos no catálogo/vitrine e nome legível no console admin. O banco já prevê o valor na migração `010`; não exige nova migração se ela estiver aplicada. Build local não comprova migração/deploy em produção.
- **Já entregue (migração `011`):** horário por dia/faixas, selo Aberto/Fechado e bloqueio de checkout fora do horário; recompra em 1 toque no dispositivo ("Pedir de novo").
- **Notificação ativa por mudança de status** (WhatsApp/e-mail) — segue pendente; a página aberta já atualiza automaticamente, mas não há push fora dela.

#### Pesquisa de referências — 7 de dezembro de 2026

Consulta a páginas públicas oficiais e descrições dos aplicativos. Recursos anunciados pelos fornecedores; não houve teste de compra nem acesso aos painéis internos. O estado de implementação das recomendações está indicado abaixo.

| Referência | O que foi observado | Aplicação ao Link2Pay |
|---|---|---|
| [Zé Delivery](https://www.ze.delivery/) | Pede o endereço para mostrar preços; apresenta bebidas, petiscos e itens de churrasco e entrega pelo parceiro próximo. | Validar região de entrega e informar frete antes de fechar o pedido. A loja continua sendo escolhida pelo link próprio do lojista. |
| [Jão — catálogo público](https://jao.delivery/) | Destaca categorias de bebidas, combos/kits e produtos com marca e volume; anuncia acompanhamento do pedido. | Facilitar navegação por categorias e descrever unidade/volume com clareza; planejar combos com composição explícita. |
| [Jão — proposta para lojistas](https://jao.delivery/parceiro) | Anuncia canal com identidade própria, mensalidade sem comissão, histórico, push e gestão de pedidos/entregadores/estoque. | Reforçar a vitrine própria e evoluir recompra, operação e retenção em etapas. Os números comerciais divulgados não foram verificados. |
| [Jão — aplicativo do consumidor](https://play.google.com/store/apps/details?hl=pt_BR&id=app.jaodelivery) | A descrição anuncia acompanhamento em tempo real e disponibilidade regional. | Atualizar status automaticamente; exibir somente prazos e disponibilidade sustentados pela operação da loja. |

**Ordem sugerida para os próximos upgrades:**

1. **Compra mais rápida — entregue em código:** atalhos por categoria combinados com busca; recompra consulta o catálogo atual, remove esgotados/removidos e informa mudanças de preço (histórico v2 com preço; aceita legado). Continua no dispositivo, sem histórico autenticado entre aparelhos. Volume/apresentação são informados nos textos do produto; variações estruturadas ficam para estoque.
2. **Entrega previsível — entregue em código (migração `013`):** configuração `stores.delivery_settings` com até 30 áreas/taxas, pedido mínimo em produtos e faixa de prazo após confirmação. Servidor calcula o frete e salva taxa/área/prazo em `orders`; retirada e lojas sem configuração continuam sem taxa. Checkout exige revisão se o total mudou; MP recebe a mesma soma em centavos. Área é declarada pelo cliente e conferida pelo lojista, sem geocodificação. Aplicar SQL antes de publicar; produção ainda não validada.
3. **Acompanhamento — entregue em código:** polling a cada 15s enquanto a página está visível, com cancelamento/retentativa e parada ao concluir entrega+pagamento; timeline com horários dos eventos. Estados compartilhados em `lib/deliveryStatus.ts`. Notificações com consentimento seguem pendentes; mapa ao vivo depende da integração real com entregadores.
4. **Combos e estoque:** combos com itens/quantidades e estoque por apresentação; reservar e liberar estoque com atomicidade e cancelamento. Uma categoria chamada "Combos" hoje organiza produtos, mas não controla seus componentes.
5. **Retenção:** cupons com elegibilidade validada no servidor, métricas de recompra e PWA; push depende de adesão e suporte do dispositivo.

Para lojas que venderem bebidas alcoólicas, o planejamento de catálogo/checkout deve contemplar restrição etária e conferência na entrega. Não ativar um bloqueio global para toda conveniência, que também vende produtos sem álcool. Essa política ainda precisa ser especificada antes da implementação de venda com restrição.

**7.3 — Entregadores + EntregaRápida**
- Tabela `drivers` + `orders.driver_id`, toggle `stores.uses_drivers`.
- Ponte com o EntregaRápida: POST de ida ao entrar em `saiu_entrega` + `/api/delivery/webhook` de volta (`orders.ext_delivery_ref`).
- **Frete por área — núcleo entregue:** áreas em JSONB `stores.delivery_settings` e snapshots de taxa/área/prazo no pedido (migração `013`). Faz parte do total e da preferência MP. Raio, coordenadas e precificação por distância seguem pendentes.

### Fase 9 — Outros verticais (só com demanda validada)
Não construir no escuro. O seletor de segmento indica a prioridade.
- **Roupas/acessórios:** variação tamanho/cor + controle de estoque.
- **Serviços/salão:** sinal de agendamento (integra **AgendaOnline**).

### White Label — estudo de templates e editor (7/dez/2026)

**Problema atual:** a vitrine já aceita logo/capa/cor, mas todos os segmentos usam o mesmo layout escuro, tipografia e organização. A marca da plataforma aparece no rodapé e no pedido. O lojista precisa de um ponto de partida adequado ao catálogo, com personalização simples e identidade consistente até o pós-compra.

**Referências públicas:** a [Nuvemshop](https://www.nuvemshop.com.br/loja-layouts-nuvem/) apresenta temas por segmento e edição de seções/blocos. A [Shopify](https://help.shopify.com/en/manual/online-store/themes/theme-structure/templates) organiza templates que recebem dados do catálogo; seu [editor de seções](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks) permite reordenar e personalizar blocos. O princípio proposto para o Link2Pay é compartilhar catálogo, carrinho, frete e checkout entre todos os modelos.

| Modelo proposto | Segmentos sugeridos | Estrutura que muda de verdade |
|---|---|---|
| Express | Conveniência, distribuidora | Cabeçalho compacto, categorias rápidas, grade densa de produtos e sacola em destaque. |
| Menu | Alimentação, lanchonete | Capa, cardápio por seção, linhas com descrição, foto lateral e preço; foco em montar o pedido. |
| Atelier | Moda, acessórios, artesanato | Identidade editorial, fotos maiores, grade com duas colunas e espaço para descrição/apresentação. |
| Studio | Serviços, beleza | Apresentação do profissional/negócio, lista de serviços e contato da loja. Agenda automática não faz parte do tema. |
| Essencial | Catálogo geral, primeiros lojistas | Lista limpa, poucas opções, boa leitura e navegação simples mesmo sem fotos. |

O segmento recomenda um modelo; não impede escolher outro. Trocar modelo preserva todos os produtos, categorias, pedidos e regras de cobrança. No estudo visual, produtos são exemplos, ações são locais e não criam pedidos; os templates ainda não estão no aplicativo publicado.

**Fluxo do editor proposto:** escolher modelo → aplicar identidade → organizar seções → prévia no celular/desktop → salvar rascunho → publicar. Alterações no editor não mudam a vitrine ao vivo até publicar. Restaurar a última versão publicada e voltar ao modelo anterior devem ser ações simples.

**Personalização inicial:** nome/logo/capa, paleta (fundo, superfície, texto, destaque e contraste de botões), fontes de uma lista curta, bordas/densidade, frase de apresentação, seções permitidas e ordem (capa, categorias, catálogo, sobre, horário e contato). Fotos e dados reais vêm do cadastro de produtos; nunca misturar catálogo fictício ao aplicar um tema. Incluir imagem social, título/descrição e ícone da loja. Atendimento ao consumidor usa os contatos do lojista.

**Arquitetura proposta:** registro de templates com identificador e versão, componentes de apresentação compartilhados e configuração JSON versionada por loja, com valores validados. Planejar campos separados de rascunho/publicado (migração futura, ainda não criada) e publicação atômica autenticada pelo dono. Lojas existentes continuam com o modelo legado enquanto não escolhem outro; configuração ausente/desconhecida usa um padrão funcional. Estilos ficam no escopo da vitrine e dos overlays, sem alterar o painel administrativo. A prévia privada usa o mesmo renderizador e checkout desativado; não expor rascunho por parâmetro público.

**White Label além da capa:** identidade da loja também em carrinho, checkout próprio, página do pedido, recibos/e-mails e compartilhamento. A etapa inicial local removeu o rodapé institucional da plataforma nas vitrines e usa o nome da loja no rodapé do catálogo. Personalizar a página do pedido e remetentes, domínio próprio e PWA exige etapas próprias; o checkout externo do MP continua sujeito às opções do provedor. Sem inserir CSS/JavaScript arbitrário como configuração do lojista.

**Ordem de entrega sugerida:** (1) editor básico + publicação/prévia e modelos Express/Essencial; (2) Menu/Atelier/Studio com os mesmos contratos de compra; (3) identidade no pedido/e-mails/SEO; (4) domínio próprio e PWA. Critérios: contraste legível, navegação por teclado, celular sem overflow, troca de template sem perda de dados, prévia sem mutações, isolamento entre lojas e testes do checkout em todos os modelos. Variações de estoque, agenda e combos pertencem aos módulos de comércio, não são habilitados apenas por escolher um tema.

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
- **Dependências:** projeto já usa Next `15.5.28`; consultar manifesto/lock e auditoria atual antes de novas atualizações.
- **Validação local:** `npm run test:security` e `npm run test:commerce` cobrem políticas, valores/frete, recompra e handlers de checkout/rastreio com dependências simuladas. Smoke no navegador com Supabase local simulado verificou compra, confirmação, liquidação autenticada, polling e configurações; não substitui validação das migrações e MP em ambiente de teste real.
- **Testes automatizados:** atualizar E2E pro modelo de assinatura e cobrir **checkout público/self-service** (`/api/public/checkout`), o **ciclo de delivery** (`setDeliveryStatus`, confirm público) e o **console admin** — crítico por mexer com dinheiro e acesso.
- **Apagar a pasta-lixo `{app`** (já ignorada no git).

---

## ❌ Cortado / adiado (e por quê)

- **Frete por raio/distância e geocodificação** → adiado; frete por área declarada já implementado no núcleo da migração `013`.
- **App/login de motoboy dentro do Link2Pay** → não construir; entrega é do **EntregaRápida** via ponte (Fase 7.3).
- **Construir 3 verticais de uma vez** → risco de espalhar esforço; vira sob demanda (Fase 9).
- **Comanda de mesa com QR** → nicho estreito (food dine-in); backlog.
- **OAuth + split de pagamento** → conflita com o modelo de mensalidade fixa (já descartado na Fase 5).
- **Impersonação por cookie de sessão** (proposta na spec do console) → entregue como **espelho read-only** (`/admin/lojistas/[id]/ver`), sem troca de sessão nem cookie — mais simples e sem risco de agir como o lojista.

> Detalhe granular do cardápio food permanece em `ROADMAP-cardapio.md` (Fases A–E originais). Specs de fase em `docs/ADMIN-CONSOLE.md` e `docs/FASE-7-DELIVERY.md`. Este arquivo é o roadmap mestre.
