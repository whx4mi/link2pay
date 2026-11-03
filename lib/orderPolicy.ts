export function shouldSettlePayOnDelivery(
  actor: 'cliente' | 'lojista',
  terminal: boolean,
  payOnDelivery: boolean | undefined,
  paymentStatus: string
): boolean {
  return actor === 'lojista' && terminal && !!payOnDelivery && paymentStatus === 'pending'
}
