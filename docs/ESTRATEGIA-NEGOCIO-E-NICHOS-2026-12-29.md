# Link2Pay: modelo de negócio, concorrência e evolução por nicho

Pesquisa e análise em **29/12/2026**. Base do produto: `main`, commit `f3d2235`, código e documentação recuperados do GitHub. Este documento apresenta **recomendações para discussão e experimentos**, sem alterar preços, contratos, trial, funcionalidades ou decisões do roadmap vigente.

## 1. Parecer executivo

**O modelo tem uma oportunidade plausível como canal próprio de pedidos para pequenos negócios que já vendem por WhatsApp e Instagram. A disposição a pagar e a rentabilidade do Link2Pay ainda precisam de validação comercial.**

A proposta mais forte é: **“Seu catálogo, pedido e cobrança organizados em um único link, com ajuda para colocar a loja para funcionar.”** Geração de links de pagamento, temas visuais, preço baixo e ausência de comissão, isoladamente, são diferenciais fáceis de encontrar no mercado.

Recomendações principais:

1. Concentrar os primeiros pilotos em **conveniência/distribuidora de varejo local** e **alimentação com cardápio simples**; escolher um como foco comercial após entrevistas e uso. Não desenvolver os cinco segmentos simultaneamente.
2. Preservar o núcleo comum e os seis modelos existentes. Módulos de nicho precisam resolver uma operação real: adicionais em alimentação, apresentações/estoque em bebidas, variações em moda e reserva/agenda em serviços.
3. Manter **R$ 29,90 como hipótese de preço do software**, com suporte básico de escopo definido. Implantação e operação assistida devem ser serviços opcionais cobrados separadamente.
4. Tratar **confiabilidade de pagamento, recebimento de pedidos e ativação do lojista** como prioridades anteriores a novos temas, app nativo ou chatbot.
5. Medir primeira venda, pedidos concluídos, conversão para pagante, retenção e tempo de atendimento por loja. Cadastro e GMV não demonstram, por si, um negócio SaaS sustentável.

Não foram fornecidos nesta análise números atuais de pagantes, faturamento recorrente, conversão, cancelamentos, CAC ou horas de suporte. A existência de três lojas com configuração de MP registrada no histórico não comprova três clientes pagantes ou ativos. Portanto, o parecer é uma validação da tese e um plano para testar a economia, não uma declaração de product-market fit.

## 2. O que sustenta a tese e o que continua em aberto

O Sebrae reportou em maio de 2026 que 73% dos empreendedores utilizavam ferramentas on-line para vender; na mesma divulgação, WhatsApp e Instagram apareciam com 82% e 57%, respectivamente. Isso sustenta a escolha dos canais, mas não mede demanda específica pelo Link2Pay nem disposição a pagar. [Pesquisa divulgada pelo Sebrae](https://df.agenciasebrae.com.br/economia-e-politica/whatsapp-lidera-vendas-entre-pequenos-negocios-e-muda-a-forma-como-meis-se-posicionam-no-digital/).

| Hipótese | Evidência disponível | Conclusão e teste necessário |
| --- | --- | --- |
| Pequenos negócios já vendem por mensagens | Pesquisa do Sebrae e alternativas oferecidas no mercado | Canal pertinente; observar o processo real de pedido de cada entrevistado |
| Falta organização entre conversa, pedido e pagamento | O produto resolve esse fluxo; intensidade da dor ainda não foi medida com clientes | Pedir exemplos de erros, perdas e tempo gasto na última semana |
| O cliente pagará R$ 29,90 | Preço definido internamente; existem substitutos gratuitos | Medir contratação real, não apenas respostas favoráveis |
| A implantação assistida aumenta ativação | Console e cadastro assistido já existem | Comparar tempo até publicação e primeira venda com e sem assistência |
| A mensalidade cobre atendimento | Não há custo por cliente ou tempo de suporte consolidado | Registrar minutos, infraestrutura, cobrança e inadimplência por coorte |
| Um produto atende cinco nichos | Núcleo comum existe; módulos específicos ainda são incompletos | Separar catálogo visual de capacidade operacional e priorizar demanda paga |

**Cliente ideal inicial proposto:** proprietário de uma loja única, já com demanda recorrente em mensagens, catálogo administrável e entrega local ou retirada. Ele precisa reduzir erros e trabalho manual e aceita divulgar seu próprio link. Quantidade de pedidos e tamanho de catálogo devem ser levantados antes de estabelecer cortes comerciais.

**Clientes que exigem outro estágio de produto:** quem busca geração automática de demanda, operação fiscal/ERP completa, estoque integrado de várias filiais, atacado com crédito e tabelas comerciais, logística nacional complexa ou agenda de equipe completa. Aceitar esses casos agora tende a aumentar escopo e suporte.

## 3. Concorrência pesquisada

Fontes oficiais públicas, sem contratação, acesso aos painéis ou teste de compra. Preços são os exibidos na consulta; podem variar por campanha, ciclo e proposta. Mensalidade, equivalência anual, promoção de entrada, comissão da plataforma e tarifa de processamento são custos diferentes.

| Referência e relação com o Link2Pay | Oferta/preço observado | Implicação para o produto |
| --- | --- | --- |
| **Anota AI — concorrente em alimentação** | Mensal: R$ 99,99 até 150 pedidos; R$ 199,99 de 151 a 250; R$ 299,99 acima de 250. Anual anunciado: 12 × R$ 99,99, pedidos ilimitados. Anuncia automação de atendimento, cardápio e gestão; pagamento on-line tem tarifas à parte. | Há concorrência com uma suíte maior. Competir em simplicidade e implantação de uma operação pequena; não prometer equivalência com automação, PDV e cozinha. [Planos oficiais](https://lp.anota.ai/). |
| **Goomer — concorrente em alimentação** | Gratuito até 30 pedidos/mês, com R$ 1,39 por excedente. Básico: R$ 99,90/mês; a página também anuncia anual em 12 × R$ 59,94. Inclui opcionais, gestão, status e configuração de entrega. | “Barato” também concorre com entrada gratuita. Adicionais e informações de entrega são parte importante da expectativa funcional. [Planos oficiais](https://goomer.com.br/planos). |
| **Consumer — concorrente operacional em alimentação** | Essencial anunciado a R$ 59,90/mês no anual; inclui PDV e cardápio básico com 30 pedidos. Profissional a R$ 179,90/mês no anual. A página anuncia implantação grátis e campanha temporária de três meses adicionais. | Implantação assistida não é exclusividade. Comparar escopo e custo total; ganhar por especialização local, entrega do catálogo e operação pelo celular. [Loja oficial](https://loja.consumer.com.br/). |
| **Jão — referência direta para bebidas** | A página para parceiros anuncia canal próprio, mensalidade fixa, identidade da loja, retenção e operação de entregadores; não foi encontrado preço público nessa oferta. | É uma referência mais próxima de conveniência do que um e-commerce genérico. Priorizar apresentação do produto, recompra e confiabilidade da entrega. [Oferta para lojistas](https://jao.delivery/parceiro). |
| **Nuvemshop — concorrente em moda e varejo** | Plano Começo gratuito; Essencial R$ 79/mês; Impulso R$ 189/mês. Há desconto anual. A comissão da plataforma depende do plano e uso de Nuvem Pago; processamento é custo separado. | O Link2Pay não deve prometer um e-commerce completo sem variações, estoque e logística. A oportunidade inicial é venda social/local com implantação mais simples. [Planos oficiais](https://www.nuvemshop.com.br/planos-e-precos). |
| **Bagy — concorrente em moda e varejo** | Impulso exibido a R$ 49/mês nos primeiros 12 meses, depois R$ 99; a página contém outras ofertas por modalidade. Anuncia catálogo, editor, pagamento e envio. | Promoções reduzem a diferença de entrada. Comparar renovação, ciclo e custos associados; não tratar preço promocional como tarifa permanente. [Planos oficiais](https://www.bagy.com.br/planos). |
| **Loja Integrada — concorrente em varejo geral** | Plano gratuito: 50 produtos e 5.000 visitas. A página principal exibe Crescimento a R$ 51/mês; a página de funcionalidades exibe equivalência trimestral de R$ 46. | Existe concorrência gratuita com pagamento e envio. Evitar campanhas genéricas de “loja virtual barata”; vender um resultado operacional definido para um público específico. [Página oficial](https://lojaintegrada.com.br/), [condição trimestral exibida](https://lojaintegrada.com.br/funcionalidades/). |
| **Trinks — concorrente em beleza/serviços agendáveis** | Agenda, agendamento on-line, financeiro e comissões. Página por faixa de profissionais; exibe R$ 76 para 1–2 profissionais, mas o texto extraído não identifica inequivocamente o ciclo dessa cifra. | Não usar esse valor como comparação mensal fechada. O cliente de salão compra organização de agenda e equipe; um tema de serviços e um link de pagamento não substituem isso. [Planos e funcionalidades](https://negocios.trinks.com/planos/). |
| **Mercado Pago — substituto para cobrança simples** | Criar e compartilhar links não tem mensalidade; o fornecedor cobra conforme transação, meio e prazo. | Se o cliente quer somente cobrar por link, o argumento para pagar pelo Link2Pay é fraco. A vantagem precisa estar no pedido estruturado e na operação. [Explicação oficial](https://www.mercadopago.com.br/blog/como-criar-link-de-pagamento). |
| **WhatsApp Business — substituto parcial de catálogo** | O aplicativo permite catálogo de produtos e serviços, organizado e compartilhável. | O ganho precisa superar o fluxo que a loja já conhece: menos perguntas repetidas, total correto, pedido completo e acompanhamento. [Documentação oficial](https://faq.whatsapp.com/405903568419894/). |
| **iFood — alternativa de marketplace e logística** | O Plano Básico anunciado para restaurantes tem 12% de comissão, 3,2% para pagamento via iFood e R$ 110/mês acima de R$ 1.800 de faturamento; há outras modalidades e condições. | Não comparar apenas a comissão: o serviço inclui presença no marketplace e, conforme plano, logística. O Link2Pay deve ser apresentado como canal direto da loja, sem garantir demanda equivalente. [Planos oficiais](https://parceiros.ifood.com.br/restaurante/como-funciona/planos). |

**Cuidado específico com Jão:** os termos públicos para lojistas descrevem também uma operação por licenciados locais e condições comerciais negociadas, inclusive comissões. Não é possível estender a promessa de mensalidade sem comissão da landing page a todos os contratos do fornecedor. Solicitar proposta da oferta equivalente antes de uma comparação comercial direta. Números de crescimento divulgados pelo concorrente não foram tratados como resultados auditados. [Termos para lojistas](https://jao.delivery/termos-lojistas).

## 4. Posicionamento e comunicação comercial

Proposta de posicionamento:

> **Link2Pay organiza as vendas que chegam pelo WhatsApp e Instagram: sua loja recebe o pedido completo, acompanha o pagamento e prepara a entrega em um só lugar. Se precisar, ajudamos a montar o catálogo.**

O lojista continua responsável por atrair seus clientes e executar a venda/entrega. A implantação deve entregar algo verificável: catálogo revisado, frete e retirada configurados, link publicado, recebimento validado e orientação de uso.

Há afirmações no guia atual que precisam ser revistas antes de ampliar aquisição: “sem taxa por venda”, “mantém sua margem inteira” e “o dinheiro é seu, na hora”. O Mercado Pago informa cobrança por processamento e diferentes prazos de recebimento. Essa documentação do provedor confirma a distinção, sem determinar a tarifa exata de cada conta ou integração do Link2Pay. [Condições oficiais do link de pagamento](https://www.mercadopago.com.br/ferramentas-para-vender/link-de-pagamento).

Texto recomendado para substituir essas promessas, após revisão comercial:

> **R$ 29,90/mês pelo sistema, sem comissão do Link2Pay sobre as vendas. As tarifas e os prazos de recebimento do Mercado Pago continuam aplicáveis conforme sua conta e forma de pagamento. Implantação e suporte gerenciado, quando contratados, são cobrados separadamente.**

“Sem maquininha” pode continuar como conveniência de cobrança à distância, sem sugerir que o processamento por cartão se torna gratuito. O nome Link2Pay pode ser mantido, acompanhado por um descritor mais amplo: **“Catálogo, pedidos e cobrança para o seu negócio.”**

Implantação e atendimento local são uma possível vantagem de execução, mas não exclusividade: Consumer anuncia implantação gratuita e a Loja Integrada mantém rede de agências. O diferencial precisa aparecer na rapidez de ativação, qualidade do catálogo, clareza de atendimento e resultado medido.

## 5. Preço, serviços e economia por cliente

### Oferta a testar, sem alterar os contratos atuais

| Componente | Hipótese comercial | Escopo sugerido para piloto |
| --- | --- | --- |
| Software | Manter R$ 29,90/mês durante a primeira validação | Funcionalidades disponíveis, ajuda básica/documentação e correção de defeitos; sem operação diária de catálogo incluída |
| Implantação opcional | Testar R$ 249 por loja | Até 30 produtos fornecidos organizados pelo cliente, um modelo existente, frete/retirada, sessão de orientação e uma revisão; sem fotografia, identidade criada do zero ou desenvolvimento exclusivo |
| Suporte gerenciado opcional | Testar adicional de R$ 69/mês; total com software de R$ 98,90 | Até 30 minutos/mês de alterações operacionais, sem acúmulo; canal e prazo de resposta combinados; falhas do sistema tratadas à parte do limite de serviço |
| Trabalho adicional | Orçamento separado | Catálogo grande/desorganizado, campanhas, cadastro recorrente e integrações específicas |

Esses valores são hipóteses de experimento, não preços aprovados nem inferidos como “ideais” pela concorrência. Medir horas reais e aceitação antes de incorporá-los à oferta. O registro de implantação/suporte no Admin já existe, mas a cobrança automática e o reconhecimento financeiro desses serviços não estão implementados.

### Cenário ilustrativo de custo mensal

Premissas arbitrárias para testar sensibilidade: custo/hora de atendimento R$ 60; infraestrutura alocada R$ 4 por loja; custo de cobrar a assinatura R$ 1. O R$ 1 não é uma taxa confirmada do provedor. Substituir por faturas e tarifas reais.

| Atendimento médio por loja/mês | Receita | Infra + cobrança | Custo do atendimento | Saldo parcial |
| --- | ---: | ---: | ---: | ---: |
| 5 minutos | R$ 29,90 | R$ 5,00 | R$ 5,00 | R$ 19,90 |
| 15 minutos | R$ 29,90 | R$ 5,00 | R$ 15,00 | R$ 9,90 |
| 30 minutos | R$ 29,90 | R$ 5,00 | R$ 30,00 | **−R$ 5,10** |

Saldo parcial não é lucro nem margem líquida: faltam tributos, aquisição, inadimplência, desenvolvimento, ferramentas e despesas fixas não alocadas. A conclusão é operacional: **R$ 29,90 fica frágil quando inclui atendimento manual frequente.**

No cenário de 15 minutos, 100 pagantes gerariam R$ 2.990 de receita e R$ 990 desse saldo parcial. Um CAC hipotético de R$ 100 levaria aproximadamente 10,1 meses para recuperar com R$ 9,90/mês, antes dos custos omitidos e sem considerar cancelamentos ou trial. Portanto, anúncios pagos amplos devem esperar evidência de retenção e margem de contribuição real.

Manter receitas separadas: **MRR do software**, **MRR de suporte contratado** e **receita pontual de implantação**. Não somar implantação ao MRR nem vendas dos lojistas à receita da plataforma. Receita contratada, efetivamente cobrada e recebida também devem ser distinguíveis.

### Trial e aquisição

Os 60 dias atuais devem ser respeitados. Para novas ofertas, a hipótese de encurtar para 14 ou 30 dias só deve ser testada após observar o tempo até o primeiro valor; não alterar benefícios já prometidos. Durante os 60 dias, trabalhar marcos de ativação em 24–72 horas e uso na primeira semana.

Aquisição inicial proposta: prospecção local com demonstração do catálogo do próprio cliente, indicação de lojistas e parceria com profissionais que já atendem pequenos comércios. Registrar o tempo do fundador e a remuneração de parceiros no CAC. Testar uma landing page por nicho, com promessa e exemplo daquele fluxo, sem anunciar recursos ainda ausentes.

## 6. Melhorias por segmento

Os segmentos atuais estão em `lib/segments.ts`: alimentação, conveniência, moda, serviços e outros. A priorização abaixo é julgamento de produto baseado na aderência do código e na concorrência, sem dados de conversão por segmento.

### 6.1 Conveniência / distribuidora

**Recorte inicial:** adega, loja de bebidas ou conveniência de varejo com entrega local. Distribuição B2B com crédito, preço por cliente e pedidos de grande volume é outro problema e deve ficar fora do primeiro pacote.

**Dor a validar:** demora para montar pedidos, confusão entre unidade/fardo, indisponibilidade após cobrança e baixa frequência de recompra pelo canal próprio. Referência de oferta: Jão; a distinção possível do Link2Pay é uma operação menor com entrada simples e implantação delimitada.

**Base existente:** modelo Express, categorias e busca, recompra no dispositivo, cupons, horários, frete por área declarada e rastreio. Estoque por apresentação, composição de combos e notificações ativas não estão prontos.

| Prioridade | Melhoria proposta | Comportamento esperado e critério de aceite |
| --- | --- | --- |
| P1 | Apresentação e estoque | SKU/unidade/volume/embalagem explícitos; separar unidade, pack e fardo sem duplicar estoque físico indevidamente. Reserva no pedido, liberação em cancelamento/expiração e confirmação idempotente. Duas compras concorrentes não vendem a última unidade duas vezes. |
| P1 | Pedido aceito e operação visível | Ação clara de aceitar/recusar, alerta persistente de pedido não visto, pausa de pedidos e prazo atualizado. O cliente distingue pedido enviado de pedido aceito. |
| P1, quando houver álcool | Política por produto e conferência na entrega | Marcar produtos restritos e orientar verificação etária na entrega; uma autodeclaração no checkout não comprova idade. Vender/entregar álcool a menores é proibido; política operacional deve acompanhar o software. [Lei 13.106/2015](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13106.htm). |
| P2 | Combos reais e complementos | “Kit churrasco” baixa componentes; gelo/petisco pode ser sugerido. Cancelamento desfaz a reserva, e indisponibilidade de um componente impede uma venda enganosa. |
| P2 | Recompra e retenção | Histórico entre dispositivos com identificação mínima adequada, opt-in para comunicação e métrica de recompra; não confundir com o histórico local já existente. |

**Métrica de valor:** tempo para aceitar, cancelamentos por falta, pedidos concluídos por loja/semana e recompra de clientes identificados. Comparar uma janela inicial com janela equivalente, registrando promoções e sazonalidade. **Não começar por:** aplicativo nativo, mapa de entregador próprio, atacado ou campanhas de IA.

### 6.2 Comida / delivery

**Recorte inicial:** marmitaria, lanchonete ou produção com poucas escolhas. Pizzarias com regras complexas, restaurantes de salão e cozinhas com múltiplas estações exigem outro nível de produto.

**Dor a validar:** pedidos incompletos, adicionais cobrados incorretamente, atraso e excesso de mensagens para esclarecer escolhas. Anota AI e Goomer deixam claro que o cliente desse mercado encontra opcionais e ferramentas operacionais, não apenas uma vitrine.

**Base existente:** tema Menu, categoria, descrição/foto, horário da loja, checkout, retirada/entrega, cupom, frete, pagamento na entrega e acompanhamento. Grupos de adicionais e agenda de disponibilidade de produtos são lacunas.

| Prioridade | Melhoria proposta | Comportamento esperado e critério de aceite |
| --- | --- | --- |
| P1 | Grupos de adicionais | “Escolha um tamanho” obrigatório; “até dois acompanhamentos”; adicionais com preço. Servidor valida mínimo/máximo e recalcula tudo; resumo e pedido mantêm escolhas e valores. |
| P1 | Disponibilidade e capacidade | Prato visível por dia/horário, pausa por produto e pausa geral de novos pedidos. Nenhum checkout é aceito só porque uma página antiga ainda mostrava disponibilidade. |
| P1 | Aceite e preparo | Pedido novo exige confirmação, informa prazo e mostra fila simples; impressão pelo navegador e alerta de pedido novo após habilitação do operador. Não prometer alertas com o navegador fechado sem mecanismo compatível. |
| P2 | Pedido agendado e sugestão de acompanhamento | Janela de retirada/entrega com capacidade controlada; sugestão discreta de bebida/sobremesa. Só implementar se os pilotos mostrarem demanda. |

**Métrica de valor:** necessidade de correção manual por pedido, tempo até aceite, pontualidade declarada versus real, ticket médio e pedidos concluídos. Vender “menos erros e pedidos completos”; não prometer aumento percentual de receita sem medição. **Não começar por:** KDS completo, comanda de salão, PDV/fiscal ou pizza de múltiplos sabores sem clientes que financiem essa complexidade.

### 6.3 Moda / acessórios

**Recorte inicial:** acessórios, pequenos catálogos e peças únicas com venda por Instagram e retirada/entrega local. Moda com grade de tamanhos e estoque volumoso só deve receber promessa comercial depois do módulo de variações.

**Dor a validar:** venda de tamanho/cor indisponível, dificuldade de mostrar detalhes e cobrança de uma peça já prometida em outra conversa. Referências: Nuvemshop e Bagy, com ecossistemas de e-commerce mais amplos.

**Base existente:** tema Atelier, fotos, descrição, categorias, cupons e pedido estruturado. Variações, galeria por produto e estoque quantitativo não estão implementados.

| Prioridade | Melhoria proposta | Comportamento esperado e critério de aceite |
| --- | --- | --- |
| P1 | Variações com estoque | Cor/tamanho/SKU e preço por combinação; opção esgotada indisponível para compra. Peça única aceita estoque 1; reserva expira e cancelamento libera. |
| P1 | Ficha de produto que resolve dúvidas | Várias fotos, medidas, material e prazo de entrega/retirada; variação escolhida aparece no carrinho e no pedido. |
| P1 | Reserva por conversa | Lojista transforma uma conversa em pedido com prazo de pagamento, sem reservar indefinidamente e sem cobrar por uma unidade inexistente. |
| P2 | Logística e pós-venda | Cotação/etiqueta por integração quando houver venda fora da região; fluxo de solicitação de troca/devolução com rastreabilidade. Não confundir disponibilizar texto de política com gerir o processo. |

**Métrica de valor:** vendas canceladas por estoque, perguntas antes da compra, reservas convertidas e tempo de cadastro. **Não começar por:** ERP, sincronização multicanal ou frete nacional próprio. Prioridade comercial provisória: posterior ao piloto local de pedidos.

### 6.4 Serviços

**Separar dois negócios:** serviços com horário (barbearia, manicure, atendimento individual) e serviços com orçamento (personalizados, reparos, trabalhos sob encomenda). Ambos aparecem como “serviços” no seletor, mas precisam de fluxos distintos.

**Dor a validar:** faltas sem sinal, conflito de horário, orçamento perdido e cobrança confusa de saldo. A Trinks é referência relevante para beleza e agenda; não representa todas as profissões de serviços.

**Base existente:** tema Studio e cobrança por pedido. O tema não é uma agenda, e o fluxo atual não possui gestão de sinal e saldo nem orçamento com aprovação.

| Prioridade | Melhoria proposta | Comportamento esperado e critério de aceite |
| --- | --- | --- |
| P1 para orçamento | Proposta → aprovação → cobrança | Descrição do trabalho, validade, prazo, itens e aceite; impedir interpretação de valor estimado como contratação final. |
| P1 para ambos | Sinal e saldo | Valor total, sinal e saldo claramente separados; pagamento parcial não torna o serviço integralmente quitado. Reagendamento, cancelamento e eventual estorno seguem um fluxo explícito. |
| P1 para agendáveis | Reserva de horário ou integração com agenda | Serviço com duração e profissional; segurar horário antes de cobrar o sinal. Concorrência entre reservas não gera duas confirmações para o mesmo horário. Se a agenda externa falhar, não cobrar como se estivesse reservado. |
| P2 | Confirmação, lembrete e reagendamento | Mensagens autorizadas e custo controlado; alteração de horário conserva a ligação com a cobrança e evita lembretes antigos. |

**Métrica de valor:** comparecimento, reservas confirmadas com sinal, conversão de orçamento e tempo até cobrança. Começar por **uma** dessas rotinas. A integração AgendaOnline citada no roadmap depende de validar o produto concreto, API, condições e disponibilidade; não foi tratada como integração existente ou pesquisada nesta análise. **Não começar por:** prontuário, comissões de equipes, pacotes complexos ou construir um concorrente completo de agenda.

### 6.5 Outros / varejo especializado

“Outros” serve à descoberta, mas não é um posicionamento comercial. Subsegmentos candidatos: presentes, artesanato pronto, artigos de pesca e pequenos catálogos especializados. Selecionar uma rotina repetida antes de criar módulo.

**Dor a validar:** descrever corretamente o produto, informar disponibilidade e transformar consulta em pedido sem repetir cadastro.

**Base existente:** tema Essencial/Original, catálogo, link, cupons e fluxo comum. Concorrentes gerais como Loja Integrada tornam difícil vencer com a promessa genérica de “loja virtual acessível”.

| Prioridade | Melhoria proposta | Comportamento esperado e critério de aceite |
| --- | --- | --- |
| P1 | Importação revisável | Planilha com prévia, validação e relatório de erros; não publicar produtos incompletos nem sobrescrever preços silenciosamente. |
| P1 | Atributos e modo de venda | Poucos atributos estruturados por subsegmento; produto à pronta entrega com preço firme separado de item sob consulta/orçamento. |
| P1 quando aplicável | Estoque e disponibilidade | Reusar o módulo comum de estoque; evitar cinco implementações distintas da mesma reserva. |
| P2 | Pedido personalizado | Campos limitados para personalização e prazo; anexo e preço final somente após orçamento, se necessário. Não impor esse fluxo a itens de preço fechado. |

**Métrica de valor:** tempo para publicar catálogo, percentual de consultas que viram pedido e minutos de suporte. Criar um novo nicho comercial quando uma mesma dor aparecer repetidamente e houver clientes dispostos a pagar por resolvê-la; “cinco relatos parecidos” pode ser um gatilho de investigação, não prova estatística de mercado.

## 7. Backlog comum e ordem de investimento

Esforço relativo: P = pequeno; M = médio; G = grande. São estimativas qualitativas, sem levantamento técnico de tarefas ou promessa de prazo. P0 precede aquisição; P1 depende do nicho escolhido; P2 depende de uso e retorno.

| Ordem | Entrega | Benefício | Esforço | Dependência / indicador |
| --- | --- | --- | --- | --- |
| P0 | Validar schema, pagamentos, webhooks e fluxo de convite | Evitar vender uma operação que não fecha o ciclo | M | Ambiente de teste real; produção conferida com contas e ações autorizadas |
| P0 | Revisar comunicação de taxas, prazos e serviços | Expectativa comercial correta | P | Texto aprovado; dúvidas/contestações registradas |
| P0 | Medir funil e suporte por loja | Escolher nicho e preço com evidência | M | Publicação → visita → checkout → pedido → pagamento/conclusão; eventos sem dados pessoais desnecessários |
| P0 | Oferta de implantação com escopo e checklist | Primeira loja utilizável com custo conhecido | P | Horas por entrega, primeira venda e retrabalho |
| P1 | Aceite, pausa e alerta de pedido | Menos pedidos esquecidos | M | Idempotência, autorização e mecanismo de alerta compatível |
| P1 | Importação com revisão e ações de catálogo | Reduzir custo de ativação | M | Qualidade do arquivo e confirmação do lojista |
| P1 | Estoque/reserva comum | Evitar vender indisponíveis | G | Concorrência, expiração, cancelamento e confirmação idempotentes |
| P1, se food vencer | Adicionais e disponibilidade por produto | Pedido completo | G | Precificação e snapshot no servidor |
| P1, se conveniência vencer | Apresentações e componentes de combo | Unidade correta e disponibilidade real | G | Estoque comum e política de restritos quando aplicável |
| P1, se moda vencer | Variações e galeria | Venda da peça correta | G | Estoque comum e fluxo de reserva |
| P1, se serviços vencer | Orçamento/sinal ou integração de agenda | Cobrança coerente com contratação/reserva | G | Modelo de pagamento parcial e agenda validada |
| P2 | Retenção, relatórios e notificações oficiais | Aumentar uso com custo mensurável | M–G | Identificação adequada, adesão, custo por mensagem e operação confiável |

**Atenção à sequência:** apresentações simples e importação podem vir antes de um estoque completo; combos que consomem componentes e promessas de disponibilidade quantitativa não. Implementar um estoque comum e adaptadores de nicho, preservando o núcleo de comércio.

Os seis temas atuais já estão entregues em código. Não refazer o editor como se fosse a lacuna principal. Identidade na página do pedido/e-mail e compartilhamento pode melhorar confiança, mas deve ser priorizada após falhas que impedem pedido, aceite ou pagamento. Não construir painel de motoboy: manter a direção de integrar logística quando houver demanda.

## 8. Validação comercial em 90 dias

Este é um calendário de aprendizado, não uma estimativa de implementação de todos os módulos. Critérios numéricos abaixo são propostas internas para decidir o próximo investimento; não são benchmarks do mercado.

| Janela | Ação | Evidência a registrar |
| --- | --- | --- |
| Dias 1–14 | 25 entrevistas, cinco por segmento; demonstração do fluxo e auditoria de um pedido recente | Dor, ferramenta atual, volume, custo percebido, recursos imprescindíveis e aceitação de oferta concreta |
| Dias 15–30 | Escolher um nicho; iniciar até dez pilotos com escopo atual, implantando somente o necessário para viabilizá-los | Quantos publicam, vendem e voltam a operar; horas de implantação e suporte; origem dos clientes |
| Dias 31–60 | Corrigir o principal bloqueio observado e medir uso semanal | Conclusão de pedidos, cancelamentos, motivos de abandono e recorrência do lojista |
| Dias 61–90 | Acompanhar o término do trial de cada piloto e a primeira contratação do software | Conversão paga, receita recebida, recusa e motivo; contribuição depois do custo real de suporte |
| Após dia 105, para pilotos iniciados no dia 15 | Observar a segunda cobrança mensal após um trial de 60 dias | Renovação real; não declarar retenção paga de dois ciclos no dia 90 |

Se o recrutamento atrasar, o calendário deve acompanhar as coortes. Não antecipar cobrança nem encurtar os 60 dias prometidos para caber no cronograma. Implantação opcional paga no início valida o serviço; não equivale a validar a assinatura mensal.

Critérios propostos para continuar investindo no primeiro nicho: pelo menos 7/10 pilotos ativados em até 72 horas após fornecerem os materiais; 6/10 com ao menos um pedido real concluído em três das últimas quatro semanas; 5/10 contratando efetivamente o software ao fim do trial; contribuição positiva com todos os custos variáveis conhecidos. Ativação aqui significa catálogo publicado e fluxo de recebimento configurado e validado; primeira venda real é um marco separado. Amostra pequena orienta a próxima rodada, sem demonstrar escala ou aderência nacional.

Se houver publicação sem uso, investigar demanda e divulgação antes de adicionar funções. Se houver uso sem pagamento, investigar valor, alternativa gratuita e oferta. Se houver pagamento com suporte excessivo, ajustar implantação, produto e serviço antes de ampliar vendas.

### Perguntas de entrevista

1. Mostre o último pedido que entrou pelo WhatsApp: como virou cobrança e entrega/serviço?
2. O que deu errado nas últimas semanas? Quanto custou em tempo, retrabalho ou venda perdida?
3. Quais ferramentas usa e quanto paga hoje? O que não pode deixar de funcionar?
4. Quem cadastra produto, muda preço e responde pedido? Quantos minutos por dia?
5. Qual quantidade de pedidos e proporção de recompra você consegue comprovar?
6. Você já divulga um link? De onde chegam os clientes? Quem faria a divulgação?
7. Qual informação falta para fechar o pedido: adicional, estoque, tamanho, horário ou orçamento?
8. O que impediria experimentar o fluxo nesta semana? Qual informação ou migração seria necessária?
9. Diante de escopo e preço claros, aceita contratar um piloto ou agendar a implantação? Registrar ação, não só elogio.
10. Se não contratar, qual alternativa escolhe e por quê?

Perguntas específicas: food — última correção de adicionais; conveniência — unidade/pack e falta após pedido; moda — última venda de variação indisponível; serviços — última falta ou conflito de agenda; outros — detalhe que mais exige explicação antes da compra.

### Instrumentação mínima

Registrar, por loja e coorte: segmento, canal de aquisição, início/fim de trial, publicação, configuração de recebimento, primeira venda real concluída, pedidos por semana, primeiro pagamento de assinatura, renovação, cancelamento e minutos de atendimento. Não contar pedidos de teste ou excluídos como ativação comercial.

Manter distintos pagamento on-line aprovado, cobrança na entrega liquidada pelo lojista e simples confirmação de entrega. Medir percentual de vendas concluídas sobre pedidos iniciados e aceitos; em serviços, sinal pago e saldo quitado são estados diferentes.

Indicadores: ativação em 72h, tempo até primeiro valor, conversão de trial para pagante, retenção por coorte, cancelamento mensal, CAC incluindo tempo comercial e contribuição por loja. Quando a base for pequena, mostrar numerador e denominador — por exemplo, 5 de 10 — junto da taxa.

## 9. Decisão recomendada

Manter a direção de **mensalidade fixa, sem comissão do Link2Pay, núcleo comum e serviço opcional de implantação**. A condição é conseguir ativar e reter lojas com custo conhecido. A pesquisa mostra concorrência e canais compatíveis; a validação que falta vem de contratação e uso.

Escolha provisória para a primeira rodada: **conveniência de varejo local**, com **food de cardápio simples** como segunda opção de descoberta. A base implementada se aproxima desses fluxos; estoque, apresentações e aceite são os próximos problemas a investigar. Se food apresentar maior conversão paga e menor custo de operação nas entrevistas/pilotos, inverter a ordem.

Moda e serviços permanecem no produto e na pesquisa, mas a promessa comercial deve respeitar as lacunas atuais. “Outros” continua como entrada para descoberta de um próximo subsegmento. Não anunciar variações, agenda, estoque ou notificações oficiais como recursos disponíveis antes da entrega e validação.

Nenhum preço, trial, contrato, ambiente, credencial, campanha ou funcionalidade foi alterado por esta análise. As decisões aprovadas continuam no roadmap; este documento é uma proposta para orientar a próxima rodada de trabalho.
