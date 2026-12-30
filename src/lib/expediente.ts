import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import iconoUrl from '../assets/icono.png'
import { usd2 } from './format'

/** Expediente de venta: reemplaza la hoja INFORMACION del "FORMATO GENERADOR IBAMOTORS 2026". */
export type Exp = Record<string, string>
type Tipo = 'texto' | 'numero' | 'select' | 'fecha' | 'area' | 'ubicacion' | 'oculto' | 'id' | 'cedula'
export interface Campo { k: string; l: string; tipo?: Tipo; op?: string[]; req?: boolean; ancho?: 2 }
export interface Seccion { id: string; titulo: string; campos: Campo[]; si?: (d: Exp) => boolean }

const SN = ['NO', 'SI']
export const SECCIONES: Seccion[] = [
  { id: 'venta', titulo: '1. Venta y pago', campos: [
    { k: 'asesor', l: 'Asesor', req: true }, { k: 'asesor_ci', l: 'CI asesor', tipo: 'cedula' }, { k: 'jefe_agencia', l: 'Jefe de agencia', req: true },
    { k: 'agencia', l: 'Agencia', req: true }, { k: 'linea', l: 'Línea', tipo: 'select', op: ['LIVIANOS', 'CAMIONES', 'PESADOS SERIE 100', 'PESADOS SERIE T5G / T7H / C7H'], req: true },
    { k: 'canal', l: 'Canal', tipo: 'select', op: ['SHOWROOM', 'LLAMADA', 'WEB', 'WHATSAPP', 'REDES SOCIALES', 'REFERIDO', 'FERIA'] },
    { k: 'prueba_manejo', l: 'Prueba de manejo', tipo: 'select', op: SN },
    { k: 'precio', l: 'Precio del vehículo (con IVA)', tipo: 'numero', req: true }, { k: 'accesorio_valor', l: 'Valor accesorios', tipo: 'numero' },
    { k: 'accesorio_detalle', l: 'Detalle de accesorios' }, { k: 'tropicalizacion', l: 'Accesorio y tropicalización', tipo: 'numero' },
    { k: 'forma_pago', l: 'Forma de pago', tipo: 'select', op: ['CONTADO', 'CREDITO'], req: true }, { k: 'entrada', l: 'Entrada', tipo: 'numero' },
    { k: 'credito_directo', l: 'Crédito directo', tipo: 'select', op: SN }, { k: 'financiera', l: 'Financiera' },
    { k: 'plazo', l: 'Plazo', tipo: 'select', op: ['NO APLICA', '12 MESES', '24 MESES', '36 MESES', '48 MESES', '60 MESES', '72 MESES'] },
    { k: 'leyenda_financiera', l: 'Leyenda de financiera (endoso)', tipo: 'select', op: ['NO APLICA', 'ENDOSADO'] },
    { k: 'seguro', l: 'Seguro', tipo: 'numero' }, { k: 'dispositivo', l: 'Dispositivo (rastreo)', tipo: 'select', op: SN }, { k: 'retencion', l: 'Retención', tipo: 'select', op: SN },
    { k: 'descuento_factura', l: 'Descuento a la factura (valor)', tipo: 'numero' }, { k: 'nota_credito', l: 'Nota de crédito (valor)', tipo: 'numero' },
    { k: 'detalle_pago', l: 'Detalle forma de pago / cuota inicial', tipo: 'area', ancho: 2 },
    { k: 'factura_con', l: 'Se factura con', tipo: 'select', op: ['CÉDULA', 'RUC', 'PASAPORTE'] }, { k: 'ciudad_factura', l: 'Ciudad de facturación', req: true },
    { k: 'observaciones', l: 'Observaciones', tipo: 'area', ancho: 2 },
  ] },
  { id: 'vehiculo', titulo: '2. Vehículo', campos: [
    { k: 'modelo', l: 'Modelo', req: true }, { k: 'anio', l: 'Año', tipo: 'numero', req: true }, { k: 'color', l: 'Color', req: true },
    { k: 'chasis', l: 'Chasis (VIN)', req: true }, { k: 'motor', l: 'N.º de motor', req: true }, { k: 'cilindraje', l: 'Cilindraje' }, { k: 'tonelaje', l: 'Tonelaje' },
    { k: 'ramv', l: 'RAMV' }, { k: 'homologacion', l: 'Modelo de homologación (ANT)' }, { k: 'n_factura', l: 'N.º de factura' }, { k: 'fecha_factura', l: 'Fecha de factura', tipo: 'fecha' },
  ] },
  { id: 'cliente', titulo: '3. Cliente (deudor)', campos: [
    { k: 'tipo_persona', l: 'Tipo de persona', tipo: 'select', op: ['NATURAL', 'JURIDICA'], req: true },
    { k: 'cedula', l: 'Cédula / RUC', tipo: 'id', req: true }, { k: 'nombres', l: 'Nombres / razón social', req: true }, { k: 'apellidos', l: 'Apellidos / nombre comercial' },
    { k: 'estado_civil', l: 'Estado civil', tipo: 'select', op: ['SOLTERO/A', 'CASADO/A', 'DIVORCIADO/A', 'VIUDO/A', 'UNIÓN DE HECHO'] }, { k: 'cargas', l: 'N.º de cargas', tipo: 'numero' },
    { k: 'email', l: 'Correo electrónico', req: true }, { k: 'sexo', l: 'Sexo', tipo: 'select', op: ['FEMENINO', 'MASCULINO'] }, { k: 'nacionalidad', l: 'Nacionalidad' },
    { k: 'profesion', l: 'Profesión' }, { k: 'ocupacion', l: 'Ocupación' }, { k: 'instruccion', l: 'Instrucción', tipo: 'select', op: ['PRIMARIA', 'SECUNDARIA', 'SUPERIOR'] },
    { k: 'parroquia_cod', l: 'Domicilio: provincia, cantón y parroquia (códigos INEC) y dirección', tipo: 'ubicacion', req: true, ancho: 2 }, { k: 'calle_principal', l: 'Calle principal', tipo: 'oculto', req: true },
    { k: 'celular', l: 'Celular', req: true }, { k: 'convencional', l: 'Convencional' },
    { k: 'lugar_trabajo', l: 'Lugar de trabajo' }, { k: 'direccion_trabajo', l: 'Dirección del trabajo' }, { k: 'actividad_economica', l: 'Actividad económica', req: true }, { k: 'cargo', l: 'Cargo' },
    { k: 'pep', l: 'Persona expuesta políticamente (PEP)', tipo: 'select', op: SN, req: true },
  ] },
  { id: 'financiero', titulo: '4. Situación financiera y origen de fondos', campos: [
    { k: 'ingresos', l: 'Ingresos mensuales', tipo: 'numero', req: true }, { k: 'egresos', l: 'Egresos mensuales', tipo: 'numero' },
    { k: 'activos', l: 'Total activos', tipo: 'numero' }, { k: 'pasivos', l: 'Total pasivos', tipo: 'numero' }, { k: 'anios_trabajo', l: 'Años de trabajo', tipo: 'numero' },
    { k: 'fondos_origen', l: 'Los fondos provienen de', req: true, ancho: 2 }, { k: 'fondos_destino', l: 'Los fondos serán utilizados para', req: true, ancho: 2 },
    { k: 'medio_pago', l: 'Medio de pago', tipo: 'select', op: ['TRANSFERENCIA', 'DEPÓSITO', 'CHEQUE', 'EFECTIVO', 'CRÉDITO FINANCIERA'] },
    { k: 'banco', l: 'Banco' }, { k: 'tipo_cuenta', l: 'Tipo de cuenta', tipo: 'select', op: ['AHORROS', 'CORRIENTE'] },
  ] },
  { id: 'conyuge', titulo: '5. Cónyuge', si: d => /CASADO|UNIÓN/.test(d.estado_civil ?? ''), campos: [
    { k: 'cy_cedula', l: 'Cédula', tipo: 'cedula' }, { k: 'cy_nombres', l: 'Nombres' }, { k: 'cy_apellidos', l: 'Apellidos' },
  ] },
  { id: 'replegal', titulo: '5. Representante legal y accionistas', si: d => d.tipo_persona === 'JURIDICA', campos: [
    { k: 'rl_cedula', l: 'Cédula representante', tipo: 'cedula', req: true }, { k: 'rl_nombres', l: 'Nombres', req: true }, { k: 'rl_apellidos', l: 'Apellidos', req: true },
    { k: 'rl_email', l: 'Correo' }, { k: 'rl_celular', l: 'Celular' }, { k: 'rl_nacionalidad', l: 'Nacionalidad' },
    { k: 'accionistas', l: 'Accionistas (nombre · CI · nacionalidad · cargo; uno por línea)', tipo: 'area', ancho: 2 },
  ] },
  { id: 'referencias', titulo: '6. Referencias personales', campos: [
    { k: 'r1_nombre', l: 'Ref. 1 nombre' }, { k: 'r1_parentesco', l: 'Ref. 1 parentesco' }, { k: 'r1_telefono', l: 'Ref. 1 teléfono' }, { k: 'r1_ciudad', l: 'Ref. 1 ciudad' },
    { k: 'r2_nombre', l: 'Ref. 2 nombre' }, { k: 'r2_parentesco', l: 'Ref. 2 parentesco' }, { k: 'r2_telefono', l: 'Ref. 2 teléfono' }, { k: 'r2_ciudad', l: 'Ref. 2 ciudad' },
  ] },
  { id: 'usado', titulo: '7. Vehículo usado en parte de pago', campos: [
    { k: 'us_aplica', l: '¿Entrega usado?', tipo: 'select', op: SN }, { k: 'us_marca', l: 'Marca' }, { k: 'us_modelo', l: 'Modelo' }, { k: 'us_anio', l: 'Año' },
    { k: 'us_km', l: 'Kilometraje' }, { k: 'us_banco_prenda', l: 'Banco de la prenda' }, { k: 'us_avaluo', l: 'Avalúo', tipo: 'numero' }, { k: 'us_deuda', l: 'Deuda', tipo: 'numero' },
  ] },
  { id: 'salida', titulo: '8. Entrega y salida', campos: [
    { k: 'chofer', l: 'Chofer que retira' }, { k: 'chofer_ci', l: 'Cédula chofer', tipo: 'cedula' }, { k: 'destino', l: 'Lugar al que se dirige' }, { k: 'carroceria', l: 'Carrocería' },
    { k: 'fecha_entrega', l: 'Fecha de entrega', tipo: 'fecha' },
    { k: 'dev_monto', l: 'Devolución: monto', tipo: 'numero' }, { k: 'dev_motivo', l: 'Devolución: motivo', ancho: 2 },
  ] },
]
export const TODOS = SECCIONES.flatMap(s => s.campos)
export const num = (v?: string) => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0

/** Cálculos que el Excel hacía con fórmulas (pestaña FACTURACION). */
export function calculos(d: Exp) {
  const pvp = num(d.precio), acc = num(d.accesorio_valor) + num(d.tropicalizacion)
  const dscto = num(d.descuento_factura), nc = num(d.nota_credito)
  const total = pvp + acc
  const aFacturar = total - dscto
  const pctDscto = total ? (dscto + nc) / total : 0
  const usadoNeto = d.us_aplica === 'SI' ? num(d.us_avaluo) - num(d.us_deuda) : 0
  const financiado = d.forma_pago === 'CREDITO' ? Math.max(0, aFacturar - num(d.entrada) - usadoNeto) : 0
  return { pvp, acc, total, dscto, nc, aFacturar, pctDscto, financiado, usadoNeto }
}
const nombreCompleto = (d: Exp) => `${d.nombres ?? ''} ${d.apellidos ?? ''}`.trim()
const direccion = (d: Exp) => [d.calle_principal, d.numero_casa && `N.º ${d.numero_casa}`, d.calle_secundaria && `y ${d.calle_secundaria}`, d.sector && `sector ${d.sector}`, d.parroquia && `parr. ${d.parroquia}`, d.canton].filter(Boolean).join(', ')
const cod = (n?: string, c?: string) => n ? `${n}${c ? ` (${c})` : ''}` : ''
const hoy = () => new Date().toLocaleDateString('es-EC', { day: '2-digit', month: 'long', year: 'numeric' })

// ---------- Documentos ----------
type Bloque = { t: 'kv'; titulo?: string; filas: [string, string | undefined][] } | { t: 'p'; texto: string } | { t: 'firmas'; quienes: string[] } | { t: 'tabla'; titulo?: string; head: string[]; body: string[][] }
export interface Documento { id: string; hoja: string; titulo: string; descripcion: string; req: string[]; si?: (d: Exp) => boolean; bloques: (d: Exp, emp: Empresa) => Bloque[] }
export interface Empresa { razon: string; ruc: string }
export const EMPRESA: Empresa = { razon: 'IBAMOTORS CIA. LTDA.', ruc: '1792472040001' }

const cli = (d: Exp): Bloque => ({ t: 'kv', titulo: 'Cliente', filas: [['Nombre / razón social', nombreCompleto(d)], ['Cédula / RUC', d.cedula], ['Dirección', direccion(d)], ['Celular', d.celular], ['Correo', d.email]] })
const veh = (d: Exp): Bloque => ({ t: 'kv', titulo: 'Vehículo', filas: [['Modelo', d.modelo], ['Año', d.anio], ['Color', d.color], ['Chasis', d.chasis], ['Motor', d.motor], ['Cilindraje', d.cilindraje], ['Tonelaje', d.tonelaje]] })
const REF = 'Texto referencial generado por el sistema. Debe ser validado por el área Legal y el Oficial de Cumplimiento antes de su uso.'

export const DOCUMENTOS: Documento[] = [
  { id: 'hoja_trabajo', hoja: 'DISEÑANDO TUS SUEÑOS', titulo: 'Hoja de trabajo y acuerdo', descripcion: 'Resumen comercial firmado por cliente y asesor', req: ['nombres', 'cedula', 'modelo', 'precio', 'forma_pago'],
    bloques: d => { const c = calculos(d); return [
      { t: 'kv', titulo: 'Datos generales', filas: [['Fecha', hoy()], ['Agencia', d.agencia], ['Asesor', d.asesor], ['Canal', d.canal], ['Prueba de manejo', d.prueba_manejo]] }, cli(d), veh(d),
      { t: 'tabla', titulo: 'Negociación', head: ['Concepto', 'Valor'], body: [['Precio del vehículo (con IVA)', usd2(c.pvp)], ['Accesorios / tropicalización', usd2(c.acc)], ['Descuento a factura', `- ${usd2(c.dscto)}`], ['Nota de crédito', usd2(c.nc)], ['Valor a facturar', usd2(c.aFacturar)], ['Entrada', usd2(num(d.entrada))], ['Valor financiado', usd2(c.financiado)], ...(d.us_aplica === 'SI' ? [['Usado en parte de pago (neto)', usd2(c.usadoNeto)]] : [])] },
      { t: 'kv', titulo: 'Forma de pago', filas: [['Forma de pago', d.forma_pago], ['Financiera', d.financiera], ['Plazo', d.plazo], ['Detalle', d.detalle_pago], ['Observaciones', d.observaciones]] },
      { t: 'firmas', quienes: ['Cliente', 'Asesor comercial', 'Jefe de agencia'] }] } },
  { id: 'orden_facturacion', hoja: 'OR FACTURACIÓN', titulo: 'Orden de facturación', descripcion: 'Datos para que facturación emita la factura', req: ['nombres', 'cedula', 'modelo', 'chasis', 'precio', 'ciudad_factura'],
    bloques: d => { const c = calculos(d); return [
      { t: 'kv', filas: [['Vendedor', d.asesor], ['Fecha', hoy()], ['Línea', d.linea], ['Agencia', d.agencia]] }, cli(d), veh(d),
      { t: 'tabla', titulo: 'Facturación', head: ['Concepto', 'Valor'], body: [['PVP', usd2(c.pvp)], ['Accesorio / tropicalización', usd2(c.acc)], ['Descuento %', `${(c.pctDscto * 100).toFixed(2)} %`], ['Descuento a factura', usd2(c.dscto)], ['Nota de crédito', usd2(c.nc)], ['PVP a facturar', usd2(c.aFacturar)]] },
      { t: 'kv', filas: [['Forma de pago', d.forma_pago], ['Se factura con', d.factura_con], ['Ciudad de facturación', d.ciudad_factura], ['Financiera', d.financiera], ['Leyenda financiera', d.leyenda_financiera], ['Seguro', d.seguro], ['Dispositivo', d.dispositivo], ['Retención', d.retencion]] },
      { t: 'firmas', quienes: ['Asesor comercial', 'Jefe de agencia', 'Facturación'] }] } },
  { id: 'facturacion', hoja: 'FACTURACION', titulo: 'Resumen de facturación', descripcion: 'Cuadro de PVP, descuentos y nota de crédito', req: ['nombres', 'cedula', 'modelo', 'precio'],
    bloques: d => { const c = calculos(d); return [
      { t: 'kv', filas: [['Línea', d.linea], ['Cliente', nombreCompleto(d)], ['RUC / cédula', d.cedula], ['Modelo', d.modelo], ['Color', d.color]] },
      { t: 'tabla', titulo: 'Valores', head: ['Concepto', 'Valor'], body: [['PVP', usd2(c.pvp)], ['Accesorio / tropicalización', usd2(c.acc)], ['Total', usd2(c.total)], ['Descuento a factura', usd2(c.dscto)], ['Nota de crédito', usd2(c.nc)], ['Descuento total %', `${(c.pctDscto * 100).toFixed(2)} %`], ['PVP a facturar', usd2(c.aFacturar)]] },
      { t: 'kv', filas: [['Forma de pago', d.forma_pago], ['Entrada', usd2(num(d.entrada))], ['Valor financiado', usd2(c.financiado)], ['Financiera', d.financiera]] }] } },
  { id: 'kyc_pn', hoja: 'CONOZCA CLIENTE PN', titulo: 'Conozca a su cliente – Persona natural', descripcion: 'Formulario de debida diligencia (UAFE)', req: ['cedula', 'nombres', 'actividad_economica', 'ingresos', 'pep', 'fondos_origen'], si: d => d.tipo_persona !== 'JURIDICA',
    bloques: d => [
      { t: 'kv', titulo: 'Datos personales', filas: [['C.I. / pasaporte', d.cedula], ['Nombres', d.nombres], ['Apellidos', d.apellidos], ['Sexo', d.sexo], ['Nacionalidad', d.nacionalidad], ['Estado civil', d.estado_civil], ['N.º de cargas', d.cargas], ['Profesión', d.profesion], ['Ocupación', d.ocupacion], ['Instrucción', d.instruccion]] },
      ...(d.cy_cedula ? [{ t: 'kv' as const, titulo: 'Cónyuge', filas: [['C.I.', d.cy_cedula], ['Nombres', `${d.cy_nombres ?? ''} ${d.cy_apellidos ?? ''}`]] as [string, string][] }] : []),
      { t: 'kv', titulo: 'Domicilio y contacto', filas: [['Provincia (cód. INEC)', cod(d.provincia, d.provincia_cod)], ['Cantón (cód. INEC)', cod(d.canton, d.canton_cod)], ['Parroquia (cód. INEC)', cod(d.parroquia, d.parroquia_cod)], ['Dirección', direccion(d)], ['Referencia', d.referencia], ['Celular', d.celular], ['Convencional', d.convencional], ['Correo', d.email]] },
      { t: 'kv', titulo: 'Actividad económica', filas: [['Actividad', d.actividad_economica], ['Lugar de trabajo', d.lugar_trabajo], ['Dirección trabajo', d.direccion_trabajo], ['Cargo', d.cargo], ['Años de trabajo', d.anios_trabajo], ['PEP', d.pep]] },
      { t: 'tabla', titulo: 'Situación financiera', head: ['Concepto', 'Valor'], body: [['Ingresos mensuales', usd2(num(d.ingresos))], ['Egresos mensuales', usd2(num(d.egresos))], ['Total activos', usd2(num(d.activos))], ['Total pasivos', usd2(num(d.pasivos))]] },
      { t: 'kv', titulo: 'Origen y destino de fondos', filas: [['Provienen de', d.fondos_origen], ['Serán utilizados para', d.fondos_destino]] },
      { t: 'tabla', titulo: 'Referencias personales', head: ['Nombre', 'Parentesco', 'Teléfono', 'Ciudad'], body: [[d.r1_nombre ?? '', d.r1_parentesco ?? '', d.r1_telefono ?? '', d.r1_ciudad ?? ''], [d.r2_nombre ?? '', d.r2_parentesco ?? '', d.r2_telefono ?? '', d.r2_ciudad ?? '']] },
      { t: 'p', texto: 'Declaro que la información proporcionada es verdadera y autorizo su verificación. ' + REF },
      { t: 'firmas', quienes: ['Cliente', 'Asesor que verificó'] }] },
  { id: 'kyc_pj', hoja: 'CONOZCA CLIENTE PJ', titulo: 'Conozca a su cliente – Persona jurídica', descripcion: 'Debida diligencia de empresas (UAFE)', req: ['cedula', 'nombres', 'actividad_economica', 'rl_cedula', 'rl_nombres', 'fondos_origen'], si: d => d.tipo_persona === 'JURIDICA',
    bloques: d => [
      { t: 'kv', titulo: 'Datos de la empresa', filas: [['RUC', d.cedula], ['Razón social / nombre comercial', nombreCompleto(d)], ['Actividad económica', d.actividad_economica], ['Correo', d.email], ['Dirección', direccion(d)], ['Teléfono', d.convencional || d.celular]] },
      { t: 'kv', titulo: 'Representante legal', filas: [['C.I.', d.rl_cedula], ['Nombres', `${d.rl_nombres ?? ''} ${d.rl_apellidos ?? ''}`], ['Correo', d.rl_email], ['Celular', d.rl_celular], ['Nacionalidad', d.rl_nacionalidad], ['PEP', d.pep]] },
      { t: 'tabla', titulo: 'Accionistas', head: ['Detalle'], body: (d.accionistas || '—').split('\n').map(x => [x]) },
      { t: 'tabla', titulo: 'Situación financiera', head: ['Concepto', 'Valor'], body: [['Ingresos mensuales', usd2(num(d.ingresos))], ['Total activos', usd2(num(d.activos))], ['Total pasivos', usd2(num(d.pasivos))]] },
      { t: 'kv', titulo: 'Origen y destino de fondos', filas: [['Provienen de', d.fondos_origen], ['Serán utilizados para', d.fondos_destino]] },
      { t: 'p', texto: REF }, { t: 'firmas', quienes: ['Representante legal', 'Asesor que verificó'] }] },
  { id: 'licitud', hoja: 'LICITUD', titulo: 'Justificación de origen lícito de fondos', descripcion: 'Declaración del titular sobre el origen de los recursos', req: ['nombres', 'cedula', 'fondos_origen', 'fondos_destino'],
    bloques: d => { const c = calculos(d); return [
      { t: 'kv', filas: [['Ciudad', d.ciudad_factura], ['Fecha', hoy()], ['Agencia', d.agencia]] }, cli(d),
      ...(d.rl_cedula ? [{ t: 'kv' as const, titulo: 'Representante legal', filas: [['Nombre', `${d.rl_nombres ?? ''} ${d.rl_apellidos ?? ''}`], ['C.I.', d.rl_cedula]] as [string, string][] }] : []),
      { t: 'kv', titulo: 'Transacción', filas: [['Bien adquirido', `${d.modelo ?? ''} ${d.anio ?? ''}`], ['Monto', usd2(c.aFacturar)], ['Medio de pago', d.medio_pago], ['Banco', d.banco], ['Tipo de cuenta', d.tipo_cuenta], ['Los fondos provienen de', d.fondos_origen], ['Serán utilizados para', d.fondos_destino]] },
      { t: 'p', texto: `Yo, ${nombreCompleto(d)}, con identificación ${d.cedula ?? ''}, declaro bajo juramento que los fondos utilizados en esta transacción tienen origen lícito y no provienen de actividades ilícitas. ` + REF },
      { t: 'firmas', quienes: ['Titular', 'Oficial de cumplimiento'] }] } },
  { id: 'orden_salida', hoja: 'ORDEN DE SALIDA', titulo: 'Orden de salida y guía de remisión', descripcion: 'Documentos para despachar el vehículo', req: ['nombres', 'chasis', 'motor', 'n_factura'],
    bloques: d => [
      { t: 'kv', titulo: 'Orden de salida', filas: [['Modelo factura', d.modelo], ['Homologación', d.homologacion], ['N.º factura', d.n_factura], ['Fecha factura', d.fecha_factura], ['Cilindraje', d.cilindraje], ['Tonelaje', d.tonelaje], ['RAMV', d.ramv], ['Chasis', d.chasis], ['Motor', d.motor], ['Color', d.color]] },
      { t: 'kv', titulo: 'Guía de remisión', filas: [['Cliente', nombreCompleto(d)], ['Factura', d.n_factura], ['Chofer', d.chofer], ['Cédula chofer', d.chofer_ci], ['Lugar al que se dirige', d.destino], ['Carrocería', d.carroceria], ['Dirección', direccion(d)]] },
      { t: 'firmas', quienes: ['Bodega', 'Jefe de agencia', 'Recibe conforme'] }] },
  { id: 'carta_salida', hoja: 'SALIDA', titulo: 'Carta de salida de vehículo', descripcion: 'Autoriza el retiro del vehículo', req: ['nombres', 'cedula', 'chasis'],
    bloques: d => [{ t: 'kv', filas: [['Ciudad y fecha', `${d.ciudad_factura ?? ''}, ${hoy()}`]] },
      { t: 'p', texto: `Por medio de la presente se autoriza la salida del vehículo ${d.modelo ?? ''} ${d.anio ?? ''}, color ${d.color ?? ''}, chasis ${d.chasis ?? ''}, motor ${d.motor ?? ''}, adquirido por ${nombreCompleto(d)} con identificación ${d.cedula ?? ''}${d.chofer ? `, retirado por ${d.chofer} (C.I. ${d.chofer_ci ?? ''})` : ''}.` },
      { t: 'firmas', quienes: ['Jefe de agencia', 'Cliente'] }] },
  { id: 'aut_electronica', hoja: 'AUT ELECTRONICA', titulo: 'Autorización de facturación electrónica', descripcion: 'Autoriza el envío de la factura al correo del cliente', req: ['nombres', 'cedula', 'email'],
    bloques: d => [{ t: 'kv', filas: [['Ciudad y fecha', `${d.ciudad_factura ?? ''}, ${hoy()}`], ['N.º factura', d.n_factura]] },
      { t: 'p', texto: `Yo, ${nombreCompleto(d)}, con identificación ${d.cedula ?? ''}, autorizo que los comprobantes electrónicos sean enviados al correo ${d.email ?? ''}.` },
      { t: 'firmas', quienes: ['Cliente'] }] },
  { id: 'garantia', hoja: 'GARANTIA SINOTRUK', titulo: 'Garantía de vehículos Sinotruk', descripcion: 'Condiciones de garantía y mantenimientos', req: ['nombres', 'chasis'],
    bloques: d => [cli(d), veh(d),
      { t: 'p', texto: `Estimado(a) ${nombreCompleto(d)}: su vehículo cuenta con garantía de fábrica en motor y caja según las condiciones vigentes de la marca, siempre que la falla sea de fábrica y no por desgaste. Para mantenerla debe realizar los mantenimientos cada 5.000 km en talleres autorizados de la marca.` },
      { t: 'tabla', titulo: 'Mantenimientos obligatorios (km)', head: ['', '', '', '', ''], body: [[5, 10, 15, 20, 25], [30, 35, 40, 45, 50], [55, 60, 65, 70, 75], [80, 85, 90, 95, 100]].map(f => f.map(x => `${x}.000`)) },
      { t: 'p', texto: 'Plazo y kilometraje de garantía: según la política vigente de la marca. ' + REF }, { t: 'firmas', quienes: ['Gerencia', 'Cliente'] }] },
  { id: 'carta_datos', hoja: 'CARTA AUT. DATOS', titulo: 'Carta de autorización de datos personales', descripcion: 'Consentimiento según la Ley de Protección de Datos', req: ['nombres', 'cedula'],
    bloques: (d, e) => [{ t: 'kv', filas: [['Ciudad y fecha', `${d.ciudad_factura ?? ''}, ${hoy()}`]] },
      { t: 'p', texto: `Yo, ${nombreCompleto(d)}, con identificación ${d.cedula ?? ''}, autorizo a ${e.razon} a tratar mis datos personales para fines de la compra, facturación, matriculación, garantía, postventa y comunicaciones comerciales, conforme a la Ley Orgánica de Protección de Datos Personales. Puedo ejercer mis derechos de acceso, rectificación, eliminación y oposición en cualquier momento.` },
      { t: 'firmas', quienes: ['Cliente'] }] },
  { id: 'certificado_sri', hoja: 'CERTIFICADO CAMIONES', titulo: 'Certificado de venta y homologación (SRI)', descripcion: 'Certifica la venta y homologación ANT', req: ['nombres', 'cedula', 'n_factura', 'chasis', 'homologacion'],
    bloques: (d, e) => [{ t: 'kv', filas: [['Ciudad y fecha', `${d.ciudad_factura ?? ''}, ${hoy()}`], ['Para', 'Servicio de Rentas Internas']] },
      { t: 'p', texto: `${e.razon}, con RUC ${e.ruc}, certifica que ${nombreCompleto(d)}, con identificación ${d.cedula ?? ''}, adquirió según factura N.º ${d.n_factura ?? ''} el vehículo descrito a continuación, el cual cumplió con el proceso de homologación y consta en el listado de la Agencia Nacional de Tránsito con el modelo ${d.homologacion ?? ''}.` },
      veh(d), { t: 'firmas', quienes: ['Representante legal'] }] },
  { id: 'devolucion_cumplimiento', hoja: 'DEVOLUCION', titulo: 'Control de devolución (Oficial de cumplimiento)', descripcion: 'Revisión de cumplimiento antes de devolver valores', req: ['nombres', 'cedula', 'dev_monto'], si: d => num(d.dev_monto) > 0,
    bloques: d => [cli(d), { t: 'kv', titulo: 'Devolución', filas: [['Oficial de cumplimiento', 'Revisión requerida'], ['Transacción', `${d.modelo ?? ''} · factura ${d.n_factura ?? '—'}`], ['Monto', usd2(num(d.dev_monto))], ['Ingreso a caja', d.detalle_pago], ['Facturado', usd2(calculos(d).aFacturar)], ['Motivo', d.dev_motivo]] },
      { t: 'firmas', quienes: ['Oficial de cumplimiento', 'Jefe de agencia'] }] },
  { id: 'devolucion', hoja: 'DEVOLUCION DE FONDOS', titulo: 'Solicitud de devolución de valores', descripcion: 'Solo si hay devolución al cliente', req: ['nombres', 'cedula', 'dev_monto'], si: d => num(d.dev_monto) > 0,
    bloques: d => [{ t: 'kv', filas: [['Lugar y fecha', `${d.ciudad_factura ?? ''}, ${hoy()}`], ['Agencia', d.agencia]] }, cli(d),
      { t: 'kv', titulo: 'Devolución', filas: [['Monto', usd2(num(d.dev_monto))], ['Motivo', d.dev_motivo], ['Banco', d.banco], ['Tipo de cuenta', d.tipo_cuenta]] },
      { t: 'firmas', quienes: ['Cliente', 'Oficial de cumplimiento', 'Gerencia'] }] },
]

export function faltantes(d: Exp, doc?: Documento): string[] {
  const keys = doc ? doc.req : SECCIONES.filter(s => !s.si || s.si(d)).flatMap(s => s.campos.filter(c => c.req).map(c => c.k))
  return keys.filter(k => !String(d[k] ?? '').trim()).map(k => TODOS.find(c => c.k === k)?.l ?? k)
}
export function avance(d: Exp) {
  const req = SECCIONES.filter(s => !s.si || s.si(d)).flatMap(s => s.campos.filter(c => c.req))
  const ok = req.filter(c => String(d[c.k] ?? '').trim()).length
  const docs = DOCUMENTOS.filter(x => !x.si || x.si(d))
  return { pct: req.length ? Math.round(ok / req.length * 100) : 0, listos: docs.filter(x => !faltantes(d, x).length).length, total: docs.length }
}
export const claveExp = (opId: string) => `ibamotors-exp-${opId}`
/** Hoja de Negociación simulada (cliente ficticio "Paul Cifuentes") para la presentación. Lo demás se llena solo desde el CRM. */
export const EXP_SIMULADOS: Record<string, Exp> = {
  'opo-0099': {
    canal: 'SHOWROOM', prueba_manejo: 'SI', financiera: 'BANCO (SIMULACIÓN)', leyenda_financiera: 'ENDOSADO', dispositivo: 'SI', tropicalizacion: '', detalle_pago: 'RESERVA $5.000 / TRANSFERENCIA $30.000 / SALDO CRÉDITO 36 MESES',
    observaciones: 'Cliente simulado para presentación a gerencia.', color: 'BLANCO', chasis: 'LZZ5CLSB0SIM00099', motor: 'WP13SIM0099', homologacion: 'ZZ4257V324HF1 (SIMULACIÓN)', ramv: 'SIM-0099', n_factura: '001-001-000000999',
    estado_civil: 'CASADO/A', cargas: '2', sexo: 'MASCULINO', profesion: 'INGENIERO COMERCIAL', ocupacion: 'EMPRESARIO', instruccion: 'SUPERIOR', sector: 'IÑAQUITO', calle_principal: 'AV. AMAZONAS', calle_secundaria: 'NACIONES UNIDAS', numero_casa: 'N36-99', referencia: 'EDIFICIO DE SIMULACIÓN',
    convencional: '022000099', lugar_trabajo: 'TRANSPORTES CIFUENTES (SIMULACIÓN)', direccion_trabajo: 'PANAMERICANA NORTE KM 10', actividad_economica: 'TRANSPORTE DE CARGA POR CARRETERA', cargo: 'GERENTE PROPIETARIO',
    ingresos: '12000', egresos: '4500', activos: '350000', pasivos: '80000', anios_trabajo: '10', fondos_origen: 'INGRESOS DE LA ACTIVIDAD DE TRANSPORTE Y AHORROS', fondos_destino: 'COMPRA DE CABEZAL PARA FLOTA', medio_pago: 'TRANSFERENCIA', banco: 'BANCO (SIMULACIÓN)', tipo_cuenta: 'CORRIENTE',
    cy_cedula: '1701112227', cy_nombres: 'MARÍA JOSÉ', cy_apellidos: 'SIMULACIÓN',
    r1_nombre: 'ANDRÉS SIMULACIÓN', r1_parentesco: 'HERMANO', r1_telefono: '0990001111', r2_nombre: 'CAROLINA EJEMPLO', r2_parentesco: 'AMIGA', r2_telefono: '0990002222',
    us_aplica: 'SI', us_marca: 'HINO', us_modelo: 'GH 1726 (SIMULACIÓN)', us_anio: '2016', us_km: '480000', us_banco_prenda: 'NINGUNO', us_avaluo: '28000', us_deuda: '0',
    carroceria: 'CABEZAL', fecha_entrega: '',
  },
}
export function leerExp(opId: string): Exp | null { try { const x = localStorage.getItem(claveExp(opId)); return x ? JSON.parse(x) : EXP_SIMULADOS[opId] ? { ...EXP_SIMULADOS[opId] } : null } catch { return null } }
/** El documento de ese campo es un pasaporte (el del cliente se marca en "Se factura con"). */
export const esPasaporte = (d: Exp, k: string) => k === 'cedula' ? d.factura_con === 'PASAPORTE' : d[`${k}_pas`] === 'SI'
export const aplicables = (d: Exp) => DOCUMENTOS.filter(x => !x.si || x.si(d))

let iconoData: string | null = null
fetch(iconoUrl).then(r => r.blob()).then(b => new Promise<string>(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(b) })).then(x => { iconoData = x }).catch(() => {})

export function expedientePDF(d: Exp, docs: Documento[], emp: Empresa = EMPRESA): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight()
  docs.forEach((doc, i) => {
    if (i) pdf.addPage()
    pdf.setFillColor(11, 13, 18); pdf.rect(0, 0, W, 64, 'F'); pdf.setFillColor(217, 22, 31); pdf.rect(0, 62, W, 3, 'F')
    if (iconoData) pdf.addImage(iconoData, 'PNG', 36, 12, 42, 39)
    pdf.setTextColor(255).setFont('helvetica', 'bold').setFontSize(16).text('IBAMOTORS', iconoData ? 86 : 36, 38)
    pdf.setFont('helvetica', 'normal').setFontSize(8).text(`${emp.razon} · RUC ${emp.ruc}`, W - 36, 30, { align: 'right' }).text(`Expediente ${d.cedula ?? ''} · ${hoy()}`, W - 36, 44, { align: 'right' })
    pdf.setTextColor(20).setFont('helvetica', 'bold').setFontSize(14).text(doc.titulo.toUpperCase(), W / 2, 92, { align: 'center' })
    let y = 108
    for (const b of doc.bloques(d, emp)) {
      if (b.t !== 'firmas' && y > H - 120) { pdf.addPage(); y = 50 }
      if (b.t === 'p') { pdf.setFont('helvetica', 'normal').setFontSize(10); const l = pdf.splitTextToSize(b.texto, W - 72); pdf.text(l, 36, y + 10); y += l.length * 12 + 16; continue }
      if (b.t === 'firmas') {
        if (y + 55 > H - 30) { pdf.addPage(); y = 60 }
        y += 40; const w = (W - 72) / b.quienes.length
        b.quienes.forEach((q, j) => { const x = 36 + j * w; pdf.setDrawColor(120).line(x + 10, y, x + w - 10, y); pdf.setFontSize(9).text(q, x + w / 2, y + 12, { align: 'center' }) })
        y += 30; continue
      }
      const head = b.t === 'kv' ? (b.titulo ? [[{ content: b.titulo, colSpan: 2 }]] : undefined) : (b.titulo ? [[{ content: b.titulo, colSpan: b.head.length }]] : [b.head])
      const body = b.t === 'kv' ? b.filas.map(([k, v]) => [k, v || '—']) : b.body
      autoTable(pdf, { startY: y, theme: 'grid', margin: { left: 36, right: 36 }, styles: { fontSize: 9, cellPadding: 3 }, headStyles: { fillColor: [217, 22, 31], textColor: 255 },
        columnStyles: b.t === 'kv' ? { 0: { cellWidth: 170, fontStyle: 'bold', fillColor: [245, 245, 245] } } : {}, head, body })
      // @ts-expect-error plugin
      y = pdf.lastAutoTable.finalY + 12
    }
  })
  const n = pdf.getNumberOfPages()
  for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setFontSize(7).setTextColor(140).text(`Generado por Auto Comercial 360 · Página ${i} de ${n}`, W / 2, H - 20, { align: 'center' }) }
  return pdf
}
