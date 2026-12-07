interface DatabaseError { code?: string; message?: string }

export function isMissingTableError(error: DatabaseError | null | undefined, table: string): boolean {
  if (!error || !['42P01', 'PGRST205'].includes(error.code || '')) return false
  return new RegExp(`\\b${table}\\b`).test(error.message || '')
}

// Só permite fallback de campos opcionais explicitamente ausentes.
// Falhas de permissão, autenticação, conexão ou outras colunas não são ignoradas.
export function isMissingColumnError(error: DatabaseError | null | undefined, columns: readonly string[]): boolean {
  if (!error || !['42703', 'PGRST204'].includes(error.code || '')) return false
  return columns.some(column => new RegExp(`\\b${column}\\b`).test(error.message || ''))
}
