import type { Cotizacion, Oportunidad, Perfil } from './types'
import { CAMPOS_UBIC, ubicarPorNombre } from './dpa'
import { SECCIONES, esPasaporte, type Exp } from './expediente'

/** Origen de cada dato llenado automáticamente (se muestra junto al campo). */
export type Fuentes = Record<string, string>
const up = (s?: string | null) => (s ?? '').toString().trim().toUpperCase()
const hoyISO = () => new Date().toISOString().slice(0, 10)

/** Datos personales que se reutilizan si el cliente ya tuvo un expediente antes. */
const PERSONALES = SECCIONES.filter(s => ['cliente', 'financiero', 'conyuge', 'replegal', 'referencias'].includes(s.id)).flatMap(s => s.campos.map(c => c.k))

export function expedientesPrevios(clienteId: string, cedula: string, actual: string): Exp[] {
  const out: Exp[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!
    if (!k.startsWith('ibamotors-exp-') || k.endsWith(actual)) continue
    try { const e = JSON.parse(localStorage.getItem(k) || 'null') as Exp | null; if (e && (e._cliente_id === clienteId || (cedula && e.cedula === cedula))) out.push(e) } catch { /* noop */ }
  }
  return out.sort((a, b) => String(b._actualizado ?? '').localeCompare(String(a._actualizado ?? '')))
}

/** Todo lo que el CRM ya sabe de esta venta, con su origen. */
export function datosConocidos(o: Oportunidad, cot: Cotizacion | undefined, perfiles: Perfil[], previos: Exp[], venta?: { vin: string | null; fecha_entrega: string | null } | null): { datos: Exp; fuentes: Fuentes } {
  const datos: Exp = {}, fuentes: Fuentes = {}
  const put = (fuente: string, obj: Record<string, unknown>) => { for (const [k, v] of Object.entries(obj)) { const s = v == null ? '' : String(v).trim(); if (s && !datos[k]) { datos[k] = s; fuentes[k] = fuente } } }
  const c = o.clientes, v = o.vehiculos
  const asesor = perfiles.find(p => p.id === o.asesor_id)
  const jefe = perfiles.find(p => p.id === asesor?.supervisor_id) ?? perfiles.find(p => p.rol === 'supervisor' && p.sucursal_id === o.sucursal_id)

  if (venta) put('Postventa', { chasis: up(venta.vin), fecha_entrega: venta.fecha_entrega })
  if (cot) {
    const acc = cot.accesorios.reduce((s, a) => s + Number(a.precio), 0)
    put('Cotización', {
      precio: cot.precio_base, accesorio_valor: acc || '', accesorio_detalle: up(cot.accesorios.map(a => a.nombre).join(', ')),
      descuento_factura: Number(cot.descuento_pct) ? Math.round((Number(cot.precio_base) + acc) * Number(cot.descuento_pct)) / 100 : '',
      forma_pago: cot.forma_pago === 'credito' ? 'CREDITO' : 'CONTADO', entrada: Number(cot.entrada) || '', plazo: cot.plazo_meses ? `${cot.plazo_meses} MESES` : '', seguro: Number(cot.seguro) || '',
    })
  }
  if (c) {
    const id = c.identificacion ?? ''
    put('Cliente', {
      cedula: id, nombres: up(c.nombres), apellidos: up(c.apellidos), email: c.email, celular: c.telefono,
      tipo_persona: id.length === 13 && Number(id[2]) >= 6 ? 'JURIDICA' : id ? 'NATURAL' : '', factura_con: /[a-z]/i.test(id) ? 'PASAPORTE' : id.length === 13 ? 'RUC' : id.length === 10 ? 'CÉDULA' : '',
      ...(c.parroquia_cod ? Object.fromEntries(CAMPOS_UBIC.map(k => [k, c[k]])) : ubicarPorNombre(c.ciudad)), forma_pago: c.forma_pago === 'credito' ? 'CREDITO' : c.forma_pago === 'contado' ? 'CONTADO' : '',
      canal: { web: 'WEB', showroom: 'SHOWROOM', referido: 'REFERIDO', redes: 'REDES SOCIALES', whatsapp: 'WHATSAPP' }[c.origen ?? ''] ?? '',
    })
  }
  if (previos[0]) put('Expediente anterior', Object.fromEntries(PERSONALES.map(k => [k, previos[0][k]])))
  if (v) {
    const cc = (v.motor ?? '').match(/(\d{1,2}[.,]?\d{3})\s*cc/i)?.[1]?.replace(/[.,]/g, '')
    const ton = (v.capacidad_carga ?? v.version).match(/(\d+(?:[.,]\d+)?)\s*(?:t\b|ton)/i)?.[1]
    put('Vehículo', {
      modelo: up(`${v.modelos?.marcas?.nombre ?? ''} ${v.modelos?.nombre ?? ''} ${v.version}`), anio: v.anio, color: up(v.color), cilindraje: cc, tonelaje: ton,
      linea: v.modelos?.categoria === 'camion' ? 'CAMIONES' : 'LIVIANOS', precio: o.valor_venta ?? o.valor_estimado ?? v.precio,
    })
  }
  put('Asesor', { asesor: asesor?.nombre ? up(asesor.nombre) : '', jefe_agencia: jefe?.nombre ? up(jefe.nombre) : '' })
  put('Sucursal', { agencia: up(v?.sucursales?.nombre), ciudad_factura: up(v?.sucursales?.ciudad) })
  put('Por defecto', { nacionalidad: 'ECUATORIANA', pep: 'NO', us_aplica: 'NO', credito_directo: 'NO', dispositivo: 'NO', retencion: 'NO', prueba_manejo: 'NO', leyenda_financiera: 'NO APLICA', fondos_destino: 'COMPRA DE VEHÍCULO' })
  return { datos, fuentes }
}

/** Datos que salen de otro campo: al corregir ese campo se vuelven a calcular, salvo que el asesor los haya escrito. */
const DEPENDEN: Record<string, string[]> = { cedula: ['factura_con', 'tipo_persona', 'chofer_ci'], factura_con: ['chofer_ci'], tipo_persona: ['chofer_ci'], rl_cedula: ['chofer_ci'], rl_cedula_pas: ['chofer_ci'], nombres: ['chofer'], apellidos: ['chofer'] }
export function soltarDerivados(d: Exp, fuentes: Fuentes, k: string): Exp {
  const x = { ...d }
  for (const y of DEPENDEN[k] ?? []) if (fuentes[y] && !(y === 'factura_con' && d[y] === 'PASAPORTE')) { delete x[y]; if (y === 'chofer_ci') delete x.chofer_ci_pas }
  return x
}

/** Reglas que completan campos a partir de otros (se aplican cada vez que algo cambia). */
export function derivar(d: Exp): { datos: Exp; fuentes: Fuentes } {
  const x: Exp = {}, f: Fuentes = {}
  const si = (k: string, v: string, fuente = 'Calculado') => { if (v && !String(d[k] ?? '').trim()) { x[k] = v; f[k] = fuente } }
  if (d.canton && !d.parroquia_cod) for (const [k, v] of Object.entries(ubicarPorNombre(d.canton, d.parroquia))) si(k, v ?? '')
  const id = d.cedula ?? ''
  si('factura_con', id.length === 13 ? 'RUC' : id.length === 10 ? 'CÉDULA' : '')
  si('tipo_persona', id.length === 13 && Number(id[2]) >= 6 ? 'JURIDICA' : id.length >= 10 ? 'NATURAL' : '')
  if (d.forma_pago === 'CONTADO') si('plazo', 'NO APLICA')
  si('medio_pago', d.forma_pago === 'CREDITO' ? 'CRÉDITO FINANCIERA' : d.forma_pago === 'CONTADO' ? 'TRANSFERENCIA' : '')
  if (d.n_factura) si('fecha_factura', hoyISO())
  si('destino', d.canton ?? '')
  si('chofer', `${d.nombres ?? ''} ${d.apellidos ?? ''}`.trim(), 'Cliente')
  const ch = d.tipo_persona === 'JURIDICA' ? 'rl_cedula' : 'cedula'
  if (!d.chofer_ci && d[ch]) { si('chofer_ci_pas', esPasaporte(d, ch) ? 'SI' : ''); si('chofer_ci', !esPasaporte(d, ch) && d[ch].length === 13 ? d[ch].slice(0, 10) : d[ch], 'Cliente') }
  si('r1_ciudad', d.r1_nombre ? (d.canton ?? '') : '')
  si('r2_ciudad', d.r2_nombre ? (d.canton ?? '') : '')
  return { datos: x, fuentes: f }
}
