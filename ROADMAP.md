# Link2Pay — Roadmap

Decisões de base: **Supabase Auth** · **token MP colado por lojista (criptografado)** · **sem taxa por venda, mensalidade fixa**.

**Princípio de arquitetura:** **núcleo de comércio único (igual para todos os verticais) + módulos por segmento (recursos Pro, construídos sob demanda).** Evitar construir módulos de nicho especulativamente — o seletor de segmento dá o sinal de para onde investir.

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

---

## 🔜 Próximas atualizações

### Fase 6 — Núcleo de comércio (vertical-agnóstico) · **prioridade máxima**
O que entrega valor para qualquer segmento e sustenta a venda do Pro.

- **Seletor de segmento no onboarding** (`stores.segment`: food | moda | serviços | outros). Barato, e habilita o gating por nicho + métrica de quem assina.
- **Pedido self-service na vitrine** (era cardápio Fase C):
  - Carrinho montado pelo cliente direto na vitrine.
  - Checkout: nome, contato, tipo (**entrega** ou **retirada**), endereço, observações.
  - Gera o pedido + **link de pagamento (Link2Pay)** ou **"pagar na entrega"** (dinheiro/cartão).
  - Pedido **cai no painel do lojista** automaticamente.
- **Identidade da vitrine** (logo, cor de destaque, capa) — cross-vertical, barato, alto impacto.
- **Link de valor aberto** (sinal, gorjeta, doação — cliente escolhe o valor) — quick win.

### Fase 7 — Módulo Food/Delivery (Pro · sob demanda)
Construir quando houver lojista food ativo. Liberado no Pro para lojas com `segment = food`.

- **Variações e complementos** (engine genérico de opções: "escolha 1", "até N", obrigatório/opcional) — base reaproveitável por outros verticais.
- **Pizza meio a meio** (só com cliente pizzaria).
- **Taxa de entrega** (fixa ou por bairro/raio) e **pedido mínimo**.
- **Horário de funcionamento** (aberto/fechado) e **pausar loja**.
- **Status do pedido** persistido (recebido → preparo → saiu → entregue) — evolução do aviso manual já entregue.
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

- **Atualizar `next` para patch `14.2.x`** (correção de segurança) — fazer já.
- **Auto-refresh** do status na página pública do pedido (sem recarregar).
- **Apagar a pasta-lixo `{app`** (já ignorada no git).
- **Testes automatizados** do fluxo de pagamento (webhook / criação de link) — crítico por mexer com dinheiro.

---

## ❌ Cortado / adiado (e por quê)

- **Cobrança recorrente** como prioridade → outro modelo de cobrança, complexo; só sob demanda (movido pra Fase 9).
- **Construir 3 verticais de uma vez** → risco de espalhar esforço; vira sob demanda (Fase 8).
- **Comanda de mesa com QR** → nicho estreito (food dine-in); backlog.
- **OAuth + split de pagamento** → conflita com o modelo de mensalidade fixa (já descartado na Fase 5).

> Detalhe granular do cardápio food permanece em `ROADMAP-cardapio.md` (Fases A–E originais). Este arquivo é o roadmap mestre.
