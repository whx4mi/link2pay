# Organização modular do Link2Pay

Estado da implementação local em 7 de dezembro de 2026.

## Áreas e navegação

O painel do lojista e o console administrativo usam layouts separados e a mesma estrutura visual (`AppShell`). O menu mostra o módulo ativo, agrupa as funções por responsabilidade e oferece um menu lateral no computador e uma gaveta de navegação no celular. Perfil, retorno e ajuda pertencem ao layout, sem repetir barras em cada página. A vitrine e a página pública do pedido continuam com sua apresentação própria.

| Área | Módulo | Rotas principais |
| --- | --- | --- |
| Admin | Visão geral | `/admin` |
| Admin | Lojistas e ficha | `/admin/lojistas`, `/admin/lojistas/[id]` |
| Admin | Implantação e suporte | `/admin/implantacoes`, `/admin/lojistas/[id]/gerenciar` |
| Admin | Assinaturas | `/admin/assinaturas` |
| Admin | Relatórios e exportações | `/admin/relatorios` |
| Admin | Auditoria | `/admin/auditoria` |
| Admin | Equipe | `/admin/equipe` |
| Lojista | Visão geral | `/dashboard` |
| Lojista | Pedidos e cobrança manual | `/orders`, `/orders/[id]`, `/new-order` |
| Lojista | Operação de entrega | `/dashboard/entregas` |
| Lojista | Catálogo | `/products`, `/products/novo`, `/products/[id]/editar`, `/products/categorias` |
| Lojista | Dados da loja | `/settings` |
| Lojista | Identidade | `/settings/identidade` |
| Lojista | Pedidos, horários e entrega | `/settings/operacao` |
| Lojista | Conta de recebimento | `/settings/pagamentos` |
| Lojista | Aparência e cupons | `/settings/aparencia`, `/settings/cupons` |
| Lojista | Assinatura do sistema | `/assinatura` |

A visão geral resume o que merece atenção; ela não contém o diretório completo de lojistas, controles de plano ou downloads. A lista de lojistas tem busca, situação e paginação de 20 registros da lista carregada. Alterações de acesso ficam na ficha, em um formulário único com ação explícita e confirmação para suspensão/revogação. Cada produto tem editor próprio; categorias têm sua própria tela.

## Camadas do código

```text
app/admin/* e app/settings/*, app/products/*
  rotas e layouts do Next; entradas pequenas para cada tarefa

app/components/platform/
  AppShell, MerchantLayout, ModuleHeader, ícones e estilos dos painéis

app/features/admin/
  visão geral, clientes, assinaturas, relatórios, auditoria,
  serviços de implantação e formulários administrativos

app/features/catalog/
  listagem, categorias e editor de produtos

app/features/store/
  configurações por seção, editor de aparência e cupons

lib/navigation.ts
  mapa de módulos, grupos, rotas ativas e visibilidade por papel

app/api/* e lib/*
  autorização, persistência, políticas e serviços de negócio
```

Os editores do lojista são reutilizados no atendimento administrativo por `StoreWorkspace`. As rotas administrativas não importam páginas de lojista como componentes; importam os módulos de `features`. O alvo da loja permanece explícito na URL autorizada, sem trocar a identidade do operador ou alterar `getCurrentStore()` globalmente.

## Contratos de manutenção

- Crie uma rota para uma tarefa com contexto próprio. Use ações secundárias junto ao registro e um menu de opções para operações menos frequentes; não acrescente todas as funções à visão geral.
- Acrescente a navegação em `lib/navigation.ts` e use o layout existente. `page.tsx` deve compor o módulo; autorização e cálculos de negócio permanecem no servidor.
- Esconder uma opção no menu é apresentação. APIs continuam revalidando papéis. `owner` e `ops` gerenciam lojas; suporte consulta. Cadastro e implantação exigem `ops` ou `owner`; equipe exige `owner`.
- Configurações enviam apenas os campos da seção editada. `POST /api/store` preserva valores omitidos e exige nome para uma loja nova. Não enviar snapshots completos de outras seções para evitar sobrescrever uma configuração feita em outra aba.
- Erros ao ler diretório/indicadores/serviços/auditoria devem aparecer como indisponibilidade, sem transformar falha em lista vazia ou receita zero. Edições precisam preservar os campos preenchidos quando a conexão falha.
- O gerenciamento de acesso valida ação/dias/data, verifica existência da loja e registra intenção antes da alteração. Não conceder acesso como comportamento padrão para ações desconhecidas. Validade explícita termina ao fim do dia em São Paulo.
- Os estilos do painel ficam no escopo de `AppShell` e excluem descendentes de `[data-template]`; a prévia deve usar os mesmos estilos da vitrine pública.
- Uma página não deve conter outra barra de navegação global ou botão de sair próprio. Ajuda e suporte dos painéis ficam no menu, sem flutuar sobre ações de formulário.

## Validação e publicação

Executar as suítes de administração, comércio, segurança, aparência e cupons, além de `npm run build`. No navegador, validar busca, navegação por módulo, menu móvel/teclado, edição por seção, categoria/produto e gerenciamento de duas lojas, com dependências de teste. Fluxos públicos também precisam conservar carrinho e aparência.

Esta reorganização não adiciona migração. Os módulos utilizam as tabelas e políticas anteriores; implantação depende da migração 016 já documentada. Build e testes locais não confirmam o deploy ou o schema remoto.

## Próximas etapas de arquitetura

Para crescimento do volume de lojas e pedidos, evoluir a paginação e filtros para o servidor, substituir agregações completas por consultas paginadas/SQL apropriado, ampliar métricas operacionais e estabelecer verificação de carga. A paginação visual atual não elimina limites das consultas existentes. Novas áreas de negócio devem seguir a divisão por domínio e contratos de autorização, mantendo indicadores e cobrança consistentes.
