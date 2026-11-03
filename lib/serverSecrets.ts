import { timingSafeEqual } from 'node:crypto'

export function hasValidBearerSecret(secret: string | null | undefined, authorization: string | null): boolean {
  if (!secret || !authorization?.startsWith('Bearer ')) return false
  const supplied = authorization.slice('Bearer '.length)
  const expectedBytes = Buffer.from(secret)
  const suppliedBytes = Buffer.from(supplied)
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes)
}
