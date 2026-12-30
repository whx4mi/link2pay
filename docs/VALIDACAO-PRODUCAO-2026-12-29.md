# Validação de produção — 29/dez/2026

Versão conferida: `29333884242995c17a73584195e3d5537f7ee820`, em `main`. O status de commit do GitHub informa Vercel `success`, com [implantação correspondente](https://vercel.com/andrescherer0-1115s-projects/link2pay/ArQ9GckEx2kWWn7EoZHp6R2PuPfz). O usuário informou migração aplicada e implantação Ready. As verificações abaixo foram realizadas no ambiente remoto, sem criar pedidos, cobranças ou ajustar saldos.

## Evidências confirmadas

| Camada | Resultado observado |
| --- | --- |
| Site | `https://link2pay.vercel.app/` retornou 200 com título novo, demonstração, R$ 29,90/mês e trial de 60 dias. |
| Páginas e imagens | Login, cadastro, documentação e as duas imagens da landing retornaram 200. Não foi criada conta. |
| Navegador | Demonstração: seleção de pack, reserva ilustrativa de 6 unidades e aceite funcionaram. Menu móvel abriu e fechou com Escape; sem overflow horizontal ou imagens quebradas na visualização conferida. Console observado sem erros/avisos. A demonstração não valida transações do banco. |
| Acesso privado | Sem sessão, dashboard, produtos e entregas retornaram 307 para login. APIs de estoque e pedidos retornaram 401. |
| Admin autenticado | Diretório de lojistas e implantação carregaram com a sessão existente, sem alterações comerciais. |
| Vitrines/API | `loja1`, `cacaepesca` e `r-k-store`: 200, Cache-Control no-store; respectivamente 2, 0 e 4 produtos ativos. As apresentações novas aparecem no JSON; sem token MP ou identificador privado de estoque no payload. |
| Vitrine no navegador | `/loja/loja1` carregou categorias e apresentação Unidade. Adicionar produto e abrir revisão mostrou total R$ 15,50. Loja estava fechada, com aviso de horário. Carrinho foi esvaziado após a conferência; pedido não foi enviado. |
| Supabase correto | SQL Editor autenticado no projeto `kiljjvheasxinbzlguyd`, branch main/PRODUCTION. Apenas consultas SELECT de metadados. |
| Migração 017 | `inventory_stocks` e `inventory_reservations` existem com RLS true. Funções `save_catalog_product(uuid,uuid,jsonb)` e `act_on_store_order(uuid,text,text,text)` presentes. Três gatilhos esperados presentes; cinco novas colunas de products e quatro de orders presentes. |
| Cron | Acesso sem Bearer retornou 401, indicando proteção ativa e segredo configurado. Isso não comprova agendamento nem execução bem-sucedida. |

## Limites e pendências

- Os seis produtos ativos retornados nas vitrines não mostraram disponibilidade controlada por saldo. A instalação da 017 está confirmada, mas reserva, aceite, baixa, recusa e liberação ainda precisam de ensaio com catálogo/loja de teste e saldo conhecido. Não preencher estoques de lojas reais com valores fictícios.
- Conferir o agendador externo e seu histórico de execuções com frequência compatível com reservas; não foi executado cron autenticado durante a validação.
- Pagamento, validade/descriptografia dos tokens MP, webhook, estorno e entrega de e-mails não foram testados. `can_pay_online: true` confirma somente presença de token armazenado. A pendência histórica de recadastro dos tokens continua sem confirmação.
- R&K Store expõe produtos de teste, incluindo nomes Produto Gratis, ProdutoGratuito e SubCentavo, além de um nome contendo marcação de teste. Revisar o catálogo antes de divulgar essa loja. Nenhum produto foi alterado ou removido.
- Estes resultados não certificam todas as políticas/permissões do banco, contenção entre conexões ou migrações anteriores completas.

Conclusão: publicação, apresentação pública, leitura do catálogo e estrutura da 017 conferidas. Validação transacional e operacional completa ainda pendente. Respostas HTTP resumidas ficaram no arquivo local ignorado `e2e/production-http.json`.
