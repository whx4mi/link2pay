# Link2Pay — Roadmap

Decisões de base: **Supabase Auth** · **token MP colado por lojista (criptografado)** · **sem taxa por venda, mensalidade fixa**.

---

## ✅ Entregue

**Fase 1 — Fundação multi-lojista**
Supabase Auth (fim do admin fixo) · tabelas `stores`/`products` com RLS · `orders.store_id` · onboarding (criar loja + colar token MP criptografado) · `create-link` e `webhook` usando o token de cada loja.

**Fase 2 — Catálogo de produtos**
CRUD de produtos (`/products`) e seleção no novo pedido — fim da redigitação.

**Fase 3 — QR Code + recibo + página pública**
QR Code do link (presencial) · página pública do pedido (`/p/[id]`, cliente paga sem login) · recibo automático por email pro cliente.

**Fase 4 — Operação & retenção**
Cron (`/api/cron`) que **expira pedidos vencidos** e envia **lembrete de link não pago** (até 12h antes de expirar) · **tela de configurações** da loja (editar dados e trocar token MP) · **dashboard de vendas** (faturamento do mês, ticket médio, conversão, gráfico de 6 meses).

**Fase 5 — Planos & vitrine**
**Plano Free/Pro** com limite de **10 links/mês** no Free (Pro ilimitado; ativação manual via contrato) · **vitrine pública por loja** (`/loja/[slug]`) com catálogo + botão de pedido no WhatsApp · slug por loja. OAuth+split foi descartado por conflitar com o modelo de mensalidade fixa.

---

## 🔜 Próximas atualizações

**Fase 6 — Ecossistema (integração com os outros apps)**
- **AgendaOnline** → cobrança de **sinal de agendamento** via Link2Pay.
- **EntregaRápida** → gerar o link de **cobrança da entrega** ao fechar a rota.
- **Cobrança recorrente / assinatura** (mensalidades de clientes do lojista).
- **Link de valor aberto** (sinal, gorjeta, doação — cliente escolhe o valor).

---

## 🛠️ Melhorias técnicas / dívidas

- Atualizar o `next` para um patch `14.2.x` (correção de segurança).
- **Auto-refresh** da página pública do pedido (atualizar status sem recarregar).
- Apagar a pasta-lixo `{app` (já ignorada no git).
- Testes automatizados do fluxo de pagamento (webhook/criação de link).

---

## 💡 Ideias futuras (backlog)

- Cardápio digital + comanda de mesa com QR.
- Múltiplos usuários por loja (equipe).
- Notificação por WhatsApp (além do email) na confirmação.
- Relatórios exportáveis (CSV/PDF).
- App instalável (PWA) para o lojista.
