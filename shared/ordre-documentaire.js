export function comparerOrdreDocumentaire(a, b) {
  const rangA = a.rang ?? Infinity
  const rangB = b.rang ?? Infinity
  if (rangA !== rangB) return rangA - rangB
  const date = Date.parse(a.debut) - Date.parse(b.debut)
  if (date) return date
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1
}
