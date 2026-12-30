import { supabase, DEMO } from './supabase'
import { CAMPOS_UBIC, ubicarProvinciaCanton, type Ubic } from './dpa'
import { limpiarId, revisarId } from './validate'
import type { Cliente } from './types'

/** Datos encontrados para llenar un formulario. */
export interface DatosId extends Ubic { nombres?: string; apellidos?: string; telefono?: string; email?: string; actividad_economica?: string }
export interface Hallazgo { origen: 'CRM' | 'SRI'; datos: DatosId; msg: string; alerta?: boolean }
interface RespuestaRuc { estado: 'ok' | 'no_consta' | 'sin_cupo' | 'no_disponible' | 'sin_configurar'; datos?: { razonSocial: string; nombreComercial: string; estadoContribuyente: string; provincia: string; canton: string; actividadEconomica: string } }

/** El SRI da el nombre de una persona junto ("APELLIDOS NOMBRES"). Solo se separa cuando son 4 palabras sin partículas; si no, va completo en nombres. */
export function separarNombre(completo: string): { nombres: string; apellidos?: string } {
  const p = completo.trim().split(/\s+/)
  if (p.length !== 4 || p.some(x => /^(DE|DEL|LA|LAS|LOS|SAN|SANTA|VAN|VON|Y)$/i.test(x))) return { nombres: completo.trim() }
  return { apellidos: `${p[0]} ${p[1]}`, nombres: `${p[2]} ${p[3]}` }
}

const consultados = new Map<string, RespuestaRuc>() // cada RUC se pide una sola vez por sesión: el cupo es mensual
async function pedirRuc(ruc: string): Promise<RespuestaRuc> {
  const previo = consultados.get(ruc); if (previo) return previo
  const { data, error } = await supabase.functions.invoke<RespuestaRuc>('consultar-ruc', { body: { ruc } })
  if (error || !data?.estado) return { estado: 'no_disponible' }
  if (data.estado === 'ok' || data.estado === 'no_consta') consultados.set(ruc, data)
  return data
}

/** Busca primero en el CRM (solo clientes que el usuario puede ver) y, si es un RUC, en el catastro del SRI. */
export async function buscarPorId(valor: string, clienteId?: string): Promise<Hallazgo | null> {
  const v = limpiarId(valor), estado = revisarId(v).estado
  if (!/^(\d{10}|\d{13})$/.test(v) || (estado !== 'ok' && estado !== 'aviso')) return null
  const natural = Number(v[2]) <= 5
  const { data } = await supabase.from('clientes').select('*').in('identificacion', natural ? [...new Set([v, v.slice(0, 10), `${v.slice(0, 10)}001`])] : [v]).limit(5)
  const c = (data as Cliente[] | null)?.find(x => x.id !== clienteId)
  if (c) {
    const nombre = `${c.nombres} ${c.apellidos}`.trim()
    if (clienteId) return { origen: 'CRM', datos: {}, alerta: true, msg: `Ya existe otro cliente con este número: ${nombre}` }
    return { origen: 'CRM', msg: `Ya está en el CRM: ${nombre} · se llenaron los campos vacíos`, datos: {
      nombres: c.nombres, apellidos: c.apellidos, telefono: c.telefono, email: c.email ?? '', ...Object.fromEntries(CAMPOS_UBIC.map(k => [k, c[k] ?? ''])) } }
  }
  if (v.length !== 13 || clienteId) return null
  const r = await pedirRuc(v)
  if (r.estado === 'sin_configurar') return null
  if (r.estado !== 'ok' || !r.datos) return { origen: 'SRI', datos: {}, alerta: true, msg: r.estado === 'no_consta' ? `No consta en el catastro del SRI: confírmelo${DEMO ? ' (la demo solo conoce el RUC 1792472040001)' : ''}` : r.estado === 'sin_cupo' ? 'Se acabó el cupo mensual de consultas al SRI: llene los datos a mano' : 'No se pudo consultar el SRI: llene los datos a mano' }
  const d = r.datos, activo = !d.estadoContribuyente || /^ACTIVO$/i.test(d.estadoContribuyente)
  return { origen: 'SRI', alerta: !activo, msg: activo ? `SRI: ${d.razonSocial} · revise los datos llenados` : `SRI: ${d.razonSocial} figura como ${d.estadoContribuyente}`,
    datos: { ...(natural ? separarNombre(d.razonSocial) : { nombres: d.razonSocial }), actividad_economica: d.actividadEconomica, ...ubicarProvinciaCanton(d.provincia, d.canton) } }
}

/** Quita lo que llenó la consulta anterior y llena solo lo vacío; nunca pisa lo que escribió la persona. */
export function mezclarDatos<T extends object>(actual: T, nuevos: DatosId | null, anteriores: DatosId): T {
  const x = { ...actual } as Record<string, unknown>
  for (const [k, v] of Object.entries(anteriores)) if (v && x[k] === v) x[k] = ''
  for (const [k, v] of Object.entries(nuevos ?? {})) if (v && !String(x[k] ?? '').trim()) x[k] = v
  return x as T
}
