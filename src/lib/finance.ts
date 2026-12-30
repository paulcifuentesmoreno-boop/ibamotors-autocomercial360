/** Cuota de sistema francés (cuota fija). tasaAnual en %, plazo en meses. */
export function cuotaMensual(monto: number, tasaAnual: number, plazo: number): number {
  if (monto <= 0 || plazo <= 0) return 0
  const i = tasaAnual / 100 / 12
  if (i === 0) return monto / plazo
  return (monto * i) / (1 - Math.pow(1 + i, -plazo))
}

export interface Simulacion { financiado: number; cuota: number; totalPagado: number; intereses: number; costoTotal: number }

export function simular(precio: number, entrada: number, tasaAnual: number, plazo: number, seguroAnualPct = 0): Simulacion {
  const financiado = Math.max(precio - entrada, 0)
  const seguroMensual = (precio * (seguroAnualPct / 100)) / 12
  const cuotaBase = cuotaMensual(financiado, tasaAnual, plazo)
  const cuota = cuotaBase + (financiado > 0 ? seguroMensual : 0)
  const totalPagado = cuota * plazo
  return { financiado, cuota, totalPagado, intereses: cuotaBase * plazo - financiado, costoTotal: entrada + totalPagado }
}
