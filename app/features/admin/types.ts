export interface AdminStore {
  id: string; name: string; slug: string | null; plan: string; pro_until: string | null
  suspended: boolean; whatsapp: string | null; created_at: string; email: string
  orders: number; paid: number; revenue: number
}

export interface Metrics {
  negocio: {
    mrr: number; precoMensal: number
    assinantes: number; trials: number; expiradas: number; suspensas: number
    novos7: number; novos30: number
    conversao: number | null; elegiveis: number; convertidas: number
    vencendo7: number; vencendo14: number
    vencendoLista: { id: string; name: string; pro_until: string; dias: number }[]
  }
  produto: {
    gmv: number; pedidosPagos: number; ticketMedio: number; pedidos30: number; pedidosTotal: number
    ativas7: number; ativas30: number; inativas: number; totalLojas: number
    topLojistas: { id: string; name: string; revenue: number; paid: number }[]
    porSegmento: Record<string, number>
    adocao: { selfservice: number; pay_on_delivery: number; open_amount: number }
    bySource: Record<string, number>
  }
  assinatura: {
    novosAssin30: number; renov30: number; churn30: number; churnRate: number | null
    serie: { mes: string; novos: number; churn: number }[]
  }
  operacional: { semTokenCount: number; semToken: { id: string; name: string }[]; suspensas: number }
}

