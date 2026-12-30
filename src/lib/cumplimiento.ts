import { calculos, num, claveExp, leerExp, type Exp } from './expediente'
import { enviarHoja } from './hojas'
import { usd } from './format'
import { datosConocidos, derivar, expedientesPrevios } from './autollenado'
import type { Cotizacion, Oportunidad, Perfil } from './types'

/** Estado de revisión de Cumplimiento (UAFE) y de Facturación, guardado dentro de la Hoja de Negociación. */
export type EstadoCump = 'pendiente' | 'aprobado' | 'observado'
export type EstadoFact = 'pendiente' | 'facturado'
export interface Pago { fecha: string; concepto: string; medio: string; monto: number }
export const UMBRAL_EFECTIVO = 10000

export function alertasUAFE(d: Exp): { nivel: 'alta' | 'media'; texto: string }[] {
  const c = calculos(d), a: { nivel: 'alta' | 'media'; texto: string }[] = []
  const contado = c.aFacturar - c.financiado
  if (d.pep === 'SI') a.push({ nivel: 'alta', texto: 'Cliente PEP (persona expuesta políticamente): requiere debida diligencia reforzada' })
  if (d.medio_pago === 'EFECTIVO' && contado >= UMBRAL_EFECTIVO) a.push({ nivel: 'alta', texto: `Pago en efectivo de ${usd(UMBRAL_EFECTIVO)} o más: incluir en el reporte a la UAFE` })
  const ingresosAnio = num(d.ingresos) * 12
  if (ingresosAnio && contado > ingresosAnio * 1.5) a.push({ nivel: 'alta', texto: 'El pago de contado supera 1,5 veces los ingresos anuales declarados' })
  if (!num(d.ingresos)) a.push({ nivel: 'media', texto: 'No declaró ingresos mensuales' })
  if (!String(d.fondos_origen ?? '').trim()) a.push({ nivel: 'media', texto: 'Falta el origen de los fondos' })
  if (num(d.dev_monto) > 0) a.push({ nivel: 'alta', texto: `Solicitud de devolución de ${usd(num(d.dev_monto))}` })
  if (d.tipo_persona === 'JURIDICA' && !String(d.accionistas ?? '').trim()) a.push({ nivel: 'media', texto: 'Persona jurídica sin detalle de accionistas' })
  if (!String(d.parroquia_cod ?? '').trim()) a.push({ nivel: 'media', texto: 'Falta la ubicación del domicilio con códigos (provincia, cantón, parroquia)' })
  if (num(d.activos) && num(d.pasivos) > num(d.activos)) a.push({ nivel: 'media', texto: 'Pasivos mayores que activos' })
  return a
}
export const estadoCump = (d: Exp | null): EstadoCump => (d?._cump_estado as EstadoCump) || 'pendiente'
export const estadoFact = (d: Exp | null): EstadoFact => (d?._fact_estado as EstadoFact) || 'pendiente'
export function pagos(d: Exp | null): Pago[] { try { return JSON.parse(d?._pagos || '[]') } catch { return [] } }
export const CUMP_TXT: Record<EstadoCump, { t: string; c: string }> = {
  pendiente: { t: 'Pendiente de Cumplimiento', c: 'bg-amber-100 text-amber-800' },
  aprobado: { t: 'Aprobado por Cumplimiento', c: 'bg-emerald-100 text-emerald-800' },
  observado: { t: 'Observado por Cumplimiento', c: 'bg-red-100 text-red-700' },
}
/** Guarda cambios en la Hoja de Negociación de una oportunidad (fuera de la pantalla de la hoja). */
export function guardarExp(opId: string, cambios: Exp): Exp {
  const d = { ...(leerExp(opId) ?? {}), ...cambios, _actualizado: new Date().toISOString() }
  localStorage.setItem(claveExp(opId), JSON.stringify(d))
  enviarHoja(opId, { ...cambios, _actualizado: d._actualizado })
  return d
}

/** Hoja de Negociación completa (lo escrito por el asesor + lo que se llena solo desde el CRM), para las bandejas de back office. */
export function expCompleto(o: Oportunidad, cots: Cotizacion[], perfiles: Perfil[]): Exp | null {
  const g = leerExp(o.id); if (!g) return null
  const cot = cots.filter(c => c.oportunidad_id === o.id).sort((a, b) => (a.estado === 'aceptada' ? -1 : 0) - (b.estado === 'aceptada' ? -1 : 0) || b.created_at.localeCompare(a.created_at))[0]
  const escrito = Object.fromEntries(Object.entries(g).filter(([, v]) => String(v ?? '').trim()))
  let x: Exp = { ...datosConocidos(o, cot, perfiles, expedientesPrevios(o.cliente_id, g.cedula ?? o.clientes?.identificacion ?? '', o.id)).datos, ...escrito }
  x = { ...x, ...derivar(x).datos }
  return x
}
