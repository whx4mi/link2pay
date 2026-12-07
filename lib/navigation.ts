export type NavigationIcon = 'overview' | 'stores' | 'setup' | 'billing' | 'reports' | 'team' | 'audit' | 'orders' | 'delivery' | 'catalog' | 'settings'
export interface NavigationItem { href: string; label: string; description: string; icon: NavigationIcon; group: string; roles?: string[] }
export const ADMIN_NAVIGATION: NavigationItem[] = [
  { href: '/admin', label: 'Visão geral', description: 'Indicadores e prioridades da plataforma', icon: 'overview', group: 'Plataforma' },
  { href: '/admin/lojistas', label: 'Lojistas', description: 'Clientes, lojas e gestão de acesso', icon: 'stores', group: 'Plataforma' },
  { href: '/admin/implantacoes', label: 'Implantação e suporte', description: 'Acompanhamento das lojas e serviços contratados', icon: 'setup', group: 'Plataforma', roles: ['owner', 'ops'] },
  { href: '/admin/assinaturas', label: 'Assinaturas', description: 'Receita recorrente e ciclo de acesso', icon: 'billing', group: 'Gestão' },
  { href: '/admin/relatorios', label: 'Relatórios', description: 'Exportações e saúde do negócio', icon: 'reports', group: 'Gestão' },
  { href: '/admin/auditoria', label: 'Auditoria', description: 'Histórico de ações administrativas', icon: 'audit', group: 'Gestão' },
  { href: '/admin/equipe', label: 'Equipe', description: 'Administradores e permissões', icon: 'team', group: 'Gestão', roles: ['owner'] },
]
export const MERCHANT_NAVIGATION: NavigationItem[] = [
  { href: '/dashboard', label: 'Visão geral', description: 'Resultados e atividade da sua loja', icon: 'overview', group: 'Sua loja' },
  { href: '/orders', label: 'Pedidos', description: 'Vendas e links de pagamento', icon: 'orders', group: 'Operação' },
  { href: '/dashboard/entregas', label: 'Entregas', description: 'Preparação, entrega e retirada', icon: 'delivery', group: 'Operação' },
  { href: '/products', label: 'Catálogo', description: 'Produtos, fotos e categorias', icon: 'catalog', group: 'Operação' },
  { href: '/settings', label: 'Configurações', description: 'Dados, vitrine e regras da loja', icon: 'settings', group: 'Gestão' },
  { href: '/assinatura', label: 'Assinatura', description: 'Seu acesso ao Link2Pay', icon: 'billing', group: 'Gestão' },
]
export function isPlatformPath(path: string) {
  return [...MERCHANT_NAVIGATION.map(i => i.href), '/admin', '/new-order'].some(p => path === p || path.startsWith(p + '/'))
}
export function activeNavigation(path: string, items: NavigationItem[]) {
  if (path === '/new-order') return items.find(i => i.href === '/orders')
  return [...items].sort((a, b) => b.href.length - a.href.length).find(i => path === i.href || (i.href !== '/admin' && path.startsWith(i.href + '/')))
}
