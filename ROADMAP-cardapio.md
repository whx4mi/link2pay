# Roadmap — Cardápio digital (Lanches, Pizzarias, Delivery)

**Visão:** evoluir o catálogo simples (nome + preço) para um **cardápio digital** de food/delivery. O lojista monta o cardápio, o cliente monta o pedido na própria vitrine e paga pelo Link2Pay (ou na entrega). Vende-se a facilidade de pagamento **e** o cardápio — virando recurso premium (puxa upgrade pro Pro).

Hoje temos: produtos (nome, preço, ativo) e vitrine `/loja/[slug]` listando itens + botão WhatsApp.

---

## Fase A — Cardápio estruturado (base)
O mínimo pra parecer um cardápio de verdade.

- **Categorias** (Lanches, Pizzas, Bebidas, Sobremesas) com ordenação.
- **Produto rico:** descrição, **foto**, marcar como *esgotado*.
- **Vitrine reorganizada** por categorias, com fotos e busca.

> Banco: nova tabela `categories`; em `products` adicionar `description`, `image_url`, `category_id`, `sort_order`. Imagens no Supabase Storage.

## Fase B — Variações e complementos
O que torna pizzaria/lanchonete viáveis.

- **Tamanhos/variações** (P/M/G, broto/grande) com preço por tamanho.
- **Complementos/adicionais** em grupos: "escolha 1", "escolha até N", obrigatório/opcional (bacon, borda recheada, ponto da carne, acompanhamentos).
- **Pizza meio a meio** (2 sabores; preço pelo maior ou média).
- **Observação** do item ("sem cebola").

> Banco: `product_variants`, `option_groups`, `options` (com preço por opção).

## Fase C — Pedido self-service na vitrine (o pulo do gato)
Conecta cardápio → pagamento. É o coração do produto.

- **Carrinho:** o cliente monta o pedido direto na vitrine.
- **Checkout:** nome, contato, tipo (**entrega** ou **retirada**), endereço, observações.
- **Pagamento:** gera o pedido + **link de pagamento (Link2Pay)** ou opção **"pagar na entrega"** (dinheiro/cartão).
- O pedido **cai no painel do lojista** automaticamente.

## Fase D — Delivery & operação
Pra rodar o dia a dia de um delivery.

- **Taxa de entrega** (fixa ou por bairro/CEP/raio) e **pedido mínimo**.
- **Horário de funcionamento** (aberto/fechado) e botão "pausar loja".
- **Status do pedido** (recebido → em preparo → saiu pra entrega → entregue) com aviso ao cliente.
- **Painel de pedidos em tempo real** (estilo cozinha/KDS) + impressão do pedido.

## Fase E — Crescimento
- **Combos e promoções**, happy hour.
- **Cupom de desconto**.
- **Identidade da vitrine**: logo, cores, capa.
- **Avaliações** e tempo médio de entrega.
- **Integração com o EntregaRápida** (montar a rota de entrega a partir dos pedidos) — ecossistema.

---

## Como isso casa com o negócio
- **Free:** catálogo simples (como hoje).
- **Pro:** cardápio digital completo + pedidos self-service + delivery. É o gancho de venda do plano pago.

## Notas técnicas
- Fotos: **Supabase Storage** (bucket por loja) com URLs públicas.
- RLS já isola tudo por loja; as novas tabelas seguem o mesmo padrão.
- A vitrine pública continua sem login; o checkout usa as rotas públicas (como `/api/public/...`).
- Sugestão de ordem de execução: **A → B → C** primeiro (já entrega valor real), depois **D** e **E**.
