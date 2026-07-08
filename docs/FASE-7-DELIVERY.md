# Fase 7 — Delivery & Conveniência/Distribuidora

Spec de expansão do Link2Pay para o nicho de **conveniência/distribuidora com foco em delivery**, incluindo módulo de controle de entregas em rota e integração com o **EntregaRápida**.

---

## Decisões travadas (André + colega)

1. **Operação configurável por loja** — a loja decide se usa entregadores ou se o próprio dono entrega.
2. **Entregador = EntregaRápida** — não construímos app/login de motoboy dentro do Link2Pay. O Link2Pay empurra as entregas pro EntregaRápida, que cuida de rota e confirmação no celular.
3. **Pagamento decidido pelo cliente no checkout:**
   - **Online** (cartão/Pix) → já entra pago (webhook MP atual).
   - **Na entrega** → cliente escolhe **cartão / Pix / dinheiro**; se dinheiro, informa **troco para R$ X**.
4. **Horário de funcionamento definido pelo dono** — por dia da semana, com faixas distintas (ver seção própria).
5. **Frete** — adiado, definir depois (modelo de zona/raio fica de fora do 7.1).

---

## Princípio central: pagamento ≠ entrega

Hoje `orders.status` (`pending|paid|expired|cancelled`) mistura pagamento com ciclo do pedido. Pra delivery, são **dois eixos independentes**:

- **Pagamento** (`status`): não pago / pago. Mantém o que já existe.
- **Entrega** (`delivery_status`, novo): `recebido → confirmado → em_separacao → saiu_entrega → entregue`.

Um "pague na entrega" é *não pago* mas pode estar *entregue*; ao ser entregue, fecha o pagamento (dinheiro/Pix/cartão recebido). Um pago online ainda precisa percorrer o ciclo de entrega.

---

## Máquina de estados de entrega

```
recebido → confirmado → em_separacao → saiu_entrega → entregue
   │                                        │
   │                                        └─ cliente confirma "Recebi" OU operador marca "Entregue"
   ├─ cancelado
   └─ devolvido

retirada na loja:  recebido → pronto_retirada → retirado
```

Cada transição grava em `order_events` (timestamp + quem fez). Isso alimenta a timeline do cliente e o histórico de operação.

---

## Fluxo "cliente confirma / operador força"

- Na página pública `/p/[id]`, quando `delivery_status = saiu_entrega`, aparece botão grande **"Recebi meu pedido ✓"**.
  - Cliente toca → `delivered_at`, `delivered_by = 'cliente'`, `delivery_status = entregue`.
  - Se for pague-na-entrega → fecha o pagamento (`status = paid`, `paid_at = now`).
- No painel de despacho, o operador **sempre** pode marcar **"Entregue"** (cobre o cliente que esqueceu) → `delivered_by = 'operador'`.
- Guardar **quem** marcou dá confiança no número e detecta abuso.

---

## Migração Supabase (SQL)

```sql
-- 1. Novo segmento
alter table stores drop constraint if exists stores_segment_check;
alter table stores add constraint stores_segment_check
  check (segment in ('food','moda','servicos','conveniencia','outros'));

-- 2. Config de delivery na loja (configurável)
alter table stores
  add column if not exists delivery_enabled   boolean not null default false,
  add column if not exists uses_drivers        boolean not null default false, -- dono entrega vs frota
  add column if not exists delivery_fee_flat    numeric(10,2),                  -- frete (ADIADO — definir depois)
  add column if not exists delivery_zones       jsonb,                          -- frete por zona (ADIADO)
  add column if not exists business_hours       jsonb;                          -- horário por dia (ver seção)

-- 3. Entrega + pagamento no pedido
alter table orders
  add column if not exists delivery_status text not null default 'recebido'
    check (delivery_status in
      ('recebido','confirmado','em_separacao','saiu_entrega','entregue',
       'pronto_retirada','retirado','cancelado','devolvido')),
  add column if not exists delivered_at        timestamptz,
  add column if not exists delivered_by        text check (delivered_by in ('cliente','operador')),
  add column if not exists driver_id           uuid references drivers(id) on delete set null,
  add column if not exists delivery_fee        numeric(10,2) not null default 0,
  add column if not exists pay_method          text check (pay_method in ('pix','cartao','dinheiro')),
  add column if not exists change_for          numeric(10,2),       -- troco para X (só dinheiro)
  add column if not exists ext_delivery_ref    text;                -- id da entrega no EntregaRápida

-- 4. Entregadores (só se a loja usar frota)
create table if not exists drivers (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references stores(id) on delete cascade,
  name       text not null,
  whatsapp   text,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Histórico de status (timeline + auditoria)
create table if not exists order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references orders(id) on delete cascade,
  status     text not null,
  by         text,            -- 'cliente' | 'operador' | 'sistema' | driver name
  note       text,
  created_at timestamptz not null default now()
);

-- RLS: drivers e order_events seguem a dona da loja (lojista). order_events
-- também precisa de leitura pública pra timeline em /p/[id] (via service_role na rota pública).
```

> Nota: `driver_id` em `orders` referencia `drivers` — criar a tabela `drivers` antes (reordenar no migration real).

---

## Horário de funcionamento (definido pelo dono)

O dono configura em `/settings` o horário **por dia da semana**, com **faixas distintas** por dia. Cada dia pode estar fechado ou ter uma ou mais faixas (ex.: fecha pro almoço, reabre à noite).

Modelo em `stores.business_hours` (jsonb):
```json
{
  "seg": [{ "open": "18:00", "close": "23:30" }],
  "ter": [{ "open": "18:00", "close": "23:30" }],
  "qua": [],                                              // fechado
  "qui": [{ "open": "11:00", "close": "14:00" },
          { "open": "18:00", "close": "23:30" }],         // duas faixas
  "sex": [{ "open": "18:00", "close": "23:59" }],
  "sab": [{ "open": "18:00", "close": "23:59" }],
  "dom": [{ "open": "18:00", "close": "22:00" }]
}
```
Regras:
- Array vazio (ou dia ausente) = **fechado** naquele dia.
- "Aberto agora" = existe faixa do dia atual cujo intervalo contém a hora local (America/Sao_Paulo).
- Faixa que cruza a meia-noite: tratar `close < open` como virada de dia (ex.: 22:00–02:00).
- UI no painel: lista de 7 dias, toggle aberto/fechado por dia, botão "+ adicionar faixa".
- Vitrine mostra selo **Aberto / Fechado** e, se fechado, "abre às HH:MM".

## Checkout — captura de pagamento e troco

No `/api/public/checkout` e na vitrine:

- Se **online** → fluxo MP atual (Pix/cartão), `status` vira `paid` no webhook.
- Se **na entrega** → gravar `pay_method`:
  - `dinheiro` → mostrar campo "Precisa de troco? Troco para R$ ___" → `change_for`.
  - `pix`/`cartao` → só registrar a forma (recebe na porta).
- **Bloquear checkout fora do horário** (`business_hours`) com aviso "Fechado — abrimos às HH:MM".
- Frete: **adiado** — não calcular no 7.1 (`delivery_fee` fica 0).

---

## Painel de despacho (operador)

Tela nova `/dashboard/entregas` (ou aba): lista/kanban das entregas ativas em tempo real.

- Colunas = estados (`recebido` … `saiu_entrega`).
- Cada card: cliente, endereço, itens, forma de pgto + troco, botões de avançar status.
- **Som + badge de novo pedido** (operação ao vivo).
- Botão "Entregue" sempre disponível (override do operador).
- Botão "Enviar pro EntregaRápida" (ou envio automático ao entrar em `saiu_entrega`).

---

## Integração com EntregaRápida (a ponte)

Mesma stack (Next.js + Supabase). EntregaRápida já tem `deliveries` (endereço → geocode → rota → confirmação). Como os dois projetos são Supabase **separados**, a ligação limpa é por **API + webhook de callback**, não acesso cruzado ao banco.

**Ida (Link2Pay → EntregaRápida):** ao entrar em `saiu_entrega`, o Link2Pay faz POST pro EntregaRápida com:
```
{ external_ref: order.id, store_name, customer_name, address,
  contact, items_summary, pay_method, change_for, total }
```
EntregaRápida cria a `delivery`, geocoda, entra na rota do motoboy. Guardar o id retornado em `orders.ext_delivery_ref`.

**Volta (EntregaRápida → Link2Pay):** quando o motoboy confirma a entrega no EntregaRápida, ele chama um webhook novo no Link2Pay (`/api/delivery/webhook`) com `external_ref` → Link2Pay marca `delivery_status = entregue`, `delivered_by = 'operador'` (motoboy), fecha pagamento se for pague-na-entrega, grava `order_events`.

Assim o cliente, o operador (painel) **e** o motoboy (EntregaRápida) convergem pro mesmo status — qualquer um dos três fecha o pedido.

---

## Features que vendem nesse nicho

1. **Troco** — captura no checkout (feito acima). Distribuidora vive de dinheiro.
2. **Horário por dia com faixas** — `business_hours`, definido pelo dono; bloqueia checkout fora do horário.
3. **Recompra em 1 toque** — cliente repete o último pedido ("Pedir de novo").
4. **Notificação WhatsApp por status** — "🛵 Saiu pra entrega" + link de rastreio `/p/[id]`.
5. **Rastreio público com timeline** — `/p/[id]` mostra a linha do tempo de `order_events`.
6. **Frete por zona/raio** — `delivery_zones`. **Adiado** (definir depois).

---

## Faseamento sugerido (ordem de construção)

**7.1 — Núcleo (fecha o ciclo do "pague na entrega")**
- Migração: `delivery_status`, `order_events`, `delivered_at/by`, `pay_method`, `change_for`.
- `/p/[id]`: timeline + botão "Recebi meu pedido".
- Painel de despacho básico (avançar status, marcar entregue).
- Checkout: forma de pagamento na entrega + troco.

**7.2 — Conveniência/Distribuidora**
- Segmento `conveniencia`, horário de funcionamento por dia/faixas, recompra.
- Notificação WhatsApp por mudança de status.
- (Frete por zona/raio adiado — entra quando definirem o modelo.)

**7.3 — Entregadores + EntregaRápida**
- Tabela `drivers`, toggle `uses_drivers`, atribuição.
- Ponte EntregaRápida (POST de ida + `/api/delivery/webhook` de volta).

---

## Pitfalls / cuidados

- **Não confundir** `fulfillment` (delivery vs pickup, já existe) com `delivery_status` (ciclo, novo).
- Pague-na-entrega: o status só vira `paid` **na confirmação da entrega**, não antes.
- `/p/[id]` e o webhook de delivery são **públicos** → `force-dynamic` + validação por `ext_delivery_ref`/segredo (não confiar só no id).
- Idempotência no `/api/delivery/webhook` (motoboy pode reenviar).
- Frete entra no `total` e na preferência MP — revisar `lib/checkout.ts` pra somar `delivery_fee`.
- RLS: `drivers`/`order_events` por dono; leitura pública da timeline só via service_role na rota pública.
