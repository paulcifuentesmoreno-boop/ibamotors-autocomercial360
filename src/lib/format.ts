export const usd = (n: number | null | undefined) =>
  new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n || 0))
export const usd2 = (n: number | null | undefined) =>
  new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(Number(n || 0))
export const fecha = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
export const fechaHora = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString('es-EC', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
export const nombreVehiculo = (v?: { anio?: number; version?: string; modelos?: { nombre: string; marcas?: { nombre: string } } } | null) =>
  v ? `${v.modelos?.marcas?.nombre ?? ''} ${v.modelos?.nombre ?? ''} ${v.version ?? ''} ${v.anio ?? ''}`.replace(/\s+/g, ' ').trim() : '—'
export const waLink = (numero: string | null | undefined, texto: string) => {
  const n = (numero || '').replace(/\D/g, '').replace(/^0/, '593')
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`
}
export function errMsg(e: unknown): string {
  if (!e) return 'Error desconocido'
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message
  return m || 'Ocurrió un error'
}
