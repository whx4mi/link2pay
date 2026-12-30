# CEP, bairros e frete por distância

Implementado localmente em 29/dez/2026, mantendo R$ 29,90/mês e trial de 60 dias. Ainda sem commit/push/deploy. Usa o JSONB `stores.delivery_settings` existente; não exige migração 018.

## Regras do lojista

1. Em **Configurações → Pedidos e entrega**, ativar as taxas de entrega.
2. Para identificar bairros pelo CEP, informar cidade/UF e os bairros ou regiões atendidos. Uma região pode agrupar até 30 nomes de bairros. A comparação ignora acentos, maiúsculas e espaços repetidos; não aproxima bairros diferentes.
3. Para cobrar por km nos demais endereços, ativar **Cobrar por km quando não houver taxa para o bairro**. Cadastrar obrigatoriamente CEP, rua e número da loja, usando a cidade/UF acima, e informar preço por km, frete mínimo e distância máxima.
4. Taxa de bairro tem prioridade, inclusive taxa zero. Quando não há correspondência de bairro/cidade, o percurso é calculado até o endereço completo, respeitando o máximo de km. É possível usar apenas distância, com a lista de regiões vazia.
5. A cobrança considera **ida pelas ruas**, perfil de automóvel, sem trânsito em tempo real nem retorno. O percurso é estimado; não representa GPS do entregador. Valor proporcional aos metros do percurso, arredondado para cima ao centavo, com mínimo se configurado. Ex.: 4,2 km × R$ 2/km = R$ 8,40. Não arredonda a distância para quilômetros inteiros.

Se somente as áreas estiverem ativas e o CEP for geral, o cliente escolhe uma área manualmente, dentro da cidade/UF. Com o modo por km ativo, um CEP sem bairro exige o cálculo por rota; o cliente não pode forjar uma área para dispensar esse cálculo. Retirada não tem frete nem consulta de rota. Fora do limite ou sem consulta válida, o sistema informa o problema, sem criar pedido com frete zero.

## Serviços e ativação da plataforma

- **ViaCEP**: consulta de CEP gratuita, sem chave; timeout 5s, cache de 24h no servidor. Recebe somente o CEP. [Documentação](https://viacep.com.br/).
- **openrouteservice / HeiGIT**: geocodificação de rua/número e rota pelas ruas. Requer uma chave da plataforma; consultar o plano Standard gratuito e as cotas atuais no [painel do provedor](https://account.heigit.org/info/plans). A [orientação do próprio provedor](https://ask.openrouteservice.org/t/free-plan-in-an-app-with-a-paid-tier-license-cc-by-sa-4-0-personal-data-and-attribution-questions/8079) confirma uso comercial do Standard; limites, termos e atribuição devem ser acompanhados. Não é capacidade ilimitada nem SLA contratado.
- Definir **`OPENROUTESERVICE_API_KEY`** em Production na Vercel, somente servidor. Fazer novo deploy para ativar. Sem chave, o painel informa ativação pendente e o servidor impede habilitar o modo por km. Não colocar em `NEXT_PUBLIC_*`, Git, screenshots ou mensagens. `.env.example` contém apenas o nome vazio.
- A geocodificação recebe rua, número, CEP e cidade/UF; o roteador recebe coordenadas. Nome do cliente, contato, complemento e observações não são enviados ao serviço de rotas. Há atribuição dos dados no cálculo e no resumo do pedido. A política de privacidade da operação deve refletir esse processamento.
- Geocodificação: timeout 7s, cache de 24h; somente correspondência de endereço com número, rua, cidade, UF/CEP e confiança suficiente. Não usa o centro da cidade como se fosse o endereço da entrega. Origem cadastrada divergente do CEP ou endereço não localizado impede cálculo. Rotas: timeout 10s, cache de 10min por coordenadas. Endpoints do Link2Pay respondem no-store e usam o limite distribuído da 012, compartilhado com checkout. A cota do provedor é compartilhada por todas as lojas da plataforma.
- A API pública da vitrine remove o endereço de origem da configuração enviada ao comprador. Dados da conta continuam no endpoint autenticado. Não há chave por lojista nem credenciais em respostas de API.
- Os servidores públicos de demonstração Nominatim/OSRM não foram integrados. Sua capacidade/políticas não devem ser tratadas como serviço de produção sem limites. Referências: [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), [OSRM/FOSSGIS](https://routing.openstreetmap.de/about.html).

## Consistência do pedido

`POST /api/public/delivery` consulta o CEP. Para o modo por km, uma segunda ação do cliente envia rua/número para cotação. Mudar CEP aborta a consulta anterior; mudar número/rua invalida o valor por distância. Complemento não altera percurso. Alteração das regras da loja invalida a cotação no navegador.

No envio final, o servidor relê as regras, consulta o CEP e determina novamente área ou rota (com cache de dados geográficos), sem aceitar preço, distância ou coordenadas calculados pelo comprador. Confere o total em centavos. Mudança de preço ou frete gera 409 e exige revisão, antes de criar reserva/pagamento. Taxa e descrição do cálculo ficam nos snapshots já existentes `delivery_fee`/`delivery_zone`; a descrição por km registra distância, preço por km e aplicação do mínimo. Alterar configurações não reescreve pedidos recebidos.

## Validação e publicação

A validação final passou em **94 testes Node e build de produção**. Cobertura: prioridade de região inclusive taxa zero; pedido por km e total do provedor; limite/mínimo/arredondamento; CEP geral sem desvio por área forjada; origem ausente; geocódigo de bairro/cidade/rua/número/UF errado ou sem precisão; indisponibilidade/chave ausente; cotação alterada sem criação de pedido; isolamento dos dados de origem. Navegador conferiu cadastro obrigatório e gravação da tarifa, mudança de número invalidando a cotação, pedido COD e persistência da reserva. As capturas da landing foram conferidas em ampliação e visualização móvel, sem erro no console observado.

A primeira etapa de CEP foi exercitada com consulta real ao CEP público `01001-000`. A etapa de rotas usa dados simulados em testes e navegador local: **não foi usada chave real do openrouteservice**. Pedido local de R$ 35,40 = pack R$ 27 + frete R$ 8,40 para 4,2 km, com endereço salvo e reserva de seis unidades. O painel recusou origem sem número e salvou nova tarifa. A integração real de geocodificação, cobertura e cotas precisa ser validada com chave válida e endereços de teste antes de ativar para clientes.

Procedimento: configurar chave → publicar pela Vercel → ativar em loja de teste → conferir origem/destino e percurso conhecido → testar bairro fixo, região sem preço, limite, retirada e falha do provedor → liberar para as lojas desejadas. Pagamentos e e-mails reais seguem validações separadas.

Referências técnicas: [geocodificação](https://giscience.github.io/openrouteservice/api-reference/endpoints/geocoder/), [respostas Pelias](https://github.com/pelias/documentation/blob/master/response.md), [rotas e distâncias em metros](https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/requests-and-return-types).
