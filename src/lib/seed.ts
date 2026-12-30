import { desdeParroquia } from './dpa'
import fotoU70 from '../assets/fotos/u70.jpg'
import foto1167 from '../assets/fotos/1167.jpg'
/* Catálogo: modelos Sinotruk reales con precios referenciales de mercado (PatioTuerca, dic-2026). Clientes y movimientos: datos de EJEMPLO para la vista previa. No corresponden a inventario ni clientes reales. */
type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/* Ilustraciones vectoriales referenciales (no son fotografías). Vista lateral, frente a la derecha. */
function rueda(cx: number, cy: number, r = 40) {
  const rayos = Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3; return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * r * 0.5).toFixed(1)}" y2="${(cy + Math.sin(a) * r * 0.5).toFixed(1)}" stroke="#6b7280" stroke-width="4"/>` }).join('')
  return `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#07080b"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#15171c"/><circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="url(#rin)"/>${rayos}<circle cx="${cx}" cy="${cy}" r="${r * 0.16}" fill="#2b2f36"/>`
}
function cabina(x: number, c: string, alto = 1) {
  const top = 370 - 230 * alto
  return `<path d="M${x} 372 L${x} ${top + 18} Q${x} ${top} ${x + 18} ${top} L${x + 128} ${top} Q${x + 150} ${top + 4} ${x + 156} ${top + 40} L${x + 168} ${top + 120} L${x + 170} 372 Z" fill="url(#pin)"/>
<path d="M${x + 80} ${top + 22} L${x + 132} ${top + 22} Q${x + 142} ${top + 26} ${x + 146} ${top + 46} L${x + 154} ${top + 104} L${x + 80} ${top + 104} Z" fill="url(#vid)"/>
<path d="M${x + 14} ${top + 22} L${x + 70} ${top + 22} L${x + 70} ${top + 104} L${x + 14} ${top + 104} Z" fill="url(#vid)" opacity=".9"/>
<line x1="${x + 74}" y1="${top + 112}" x2="${x + 74}" y2="352" stroke="#000" stroke-opacity=".35" stroke-width="2"/>
<rect x="${x + 150}" y="${top + 140}" width="22" height="${372 - top - 168}" rx="3" fill="#0e1014"/>
${Array.from({ length: 5 }, (_, i) => `<line x1="${x + 152}" x2="${x + 170}" y1="${top + 152 + i * ((372 - top - 190) / 5)}" y2="${top + 152 + i * ((372 - top - 190) / 5)}" stroke="#3a3f47" stroke-width="3"/>`).join('')}
<rect x="${x + 156}" y="${top + 118}" width="18" height="14" rx="3" fill="#fff4d6"/>
<rect x="${x + 150}" y="352" width="30" height="22" rx="4" fill="#1b1e24"/>
<rect x="${x + 158}" y="${top + 10}" width="8" height="56" rx="3" fill="#111"/>
<rect x="${x + 6}" y="${top - 8}" width="120" height="10" rx="4" fill="${c}" opacity=".85"/>
<rect x="${x + 36}" y="338" width="34" height="8" rx="2" fill="#2b2f36"/>`
}
function vehiculoSVG(tipo: string, c: string) {
  if (tipo === 'suv' || tipo === 'camioneta') {
    const caja = tipo === 'camioneta'
    const cuerpo = caja
      ? 'M110 330 L110 268 Q112 250 132 248 L330 246 L360 246 L398 186 Q410 172 432 172 L560 172 Q582 172 598 190 L640 240 L706 256 Q728 262 730 288 L732 330 Q732 346 716 348 L120 348 Q110 346 110 330 Z'
      : 'M100 330 L104 236 Q108 196 146 186 L210 172 Q232 166 262 166 L520 166 Q552 168 574 190 L626 240 L700 256 Q726 262 728 290 L730 330 Q730 346 714 348 L116 348 Q100 346 100 330 Z'
    const vid = caja
      ? '<path d="M410 186 Q420 182 432 182 L500 182 L500 240 L380 240 Z" fill="url(#vid)"/><path d="M510 182 L556 182 Q572 182 584 196 L622 240 L510 240 Z" fill="url(#vid)"/>'
      : '<path d="M150 196 L250 180 L250 238 L140 238 Z" fill="url(#vid)"/><path d="M262 178 L388 178 L388 238 L262 238 Z" fill="url(#vid)"/><path d="M400 178 L520 178 Q546 180 562 198 L604 238 L400 238 Z" fill="url(#vid)"/>'
    const ejes = caja ? [220, 610] : [220, 600]
    return `<path d="${cuerpo}" fill="url(#pin)"/>${vid}
<path d="M${caja ? 120 : 110} 282 L716 282" stroke="#000" stroke-opacity=".25" stroke-width="2"/>
${caja ? '<line x1="360" y1="250" x2="360" y2="346" stroke="#000" stroke-opacity=".35" stroke-width="3"/>' : '<line x1="394" y1="240" x2="394" y2="346" stroke="#000" stroke-opacity=".3" stroke-width="2"/><line x1="256" y1="240" x2="256" y2="346" stroke="#000" stroke-opacity=".3" stroke-width="2"/>'}
<rect x="700" y="262" width="26" height="14" rx="4" fill="#fff4d6"/><rect x="${caja ? 112 : 102}" y="262" width="14" height="18" rx="3" fill="#e11d2a"/>
<rect x="100" y="330" width="634" height="18" rx="8" fill="#14161b"/>
<path d="M${ejes[0] - 66} 348 A66 66 0 0 1 ${ejes[0] + 66} 348 Z M${ejes[1] - 66} 348 A66 66 0 0 1 ${ejes[1] + 66} 348 Z" fill="#0b0c10"/>
${caja ? '<rect x="120" y="230" width="236" height="20" rx="4" fill="#0b0c10" opacity=".55"/>' : '<rect x="200" y="158" width="240" height="8" rx="3" fill="#1b1e24"/>'}
${rueda(ejes[0], 350, 50)}${rueda(ejes[1], 350, 50)}`
  }
  const cab = 560
  const chasis = `<rect x="70" y="344" width="${cab + 120 - 70}" height="18" rx="4" fill="#1b1e24"/><rect x="${cab - 70}" y="356" width="60" height="22" rx="4" fill="#2b2f36"/>`
  if (tipo === 'cabezal') {
    return `${chasis}<rect x="300" y="326" width="200" height="18" rx="4" fill="#3a3f47"/><rect x="330" y="314" width="120" height="14" rx="6" fill="#4b5563"/>
<rect x="${cab - 34}" y="160" width="16" height="190" rx="6" fill="#9ca3af"/>${cabina(cab, c, 1.08)}${rueda(240, 384)}${rueda(340, 384)}${rueda(cab + 70, 384)}`
  }
  if (tipo === 'volqueta') {
    return `${chasis}<path d="M70 200 L520 170 Q534 170 534 184 L532 330 L96 330 Q80 330 78 314 Z" fill="url(#pin)"/>
${Array.from({ length: 6 }, (_, i) => `<line x1="${120 + i * 70}" y1="${196 - i * 4}" x2="${120 + i * 70}" y2="326" stroke="#000" stroke-opacity=".28" stroke-width="5"/>`).join('')}
<path d="M70 200 L520 170 L520 186 L74 214 Z" fill="#000" opacity=".25"/>${cabina(cab, c)}${rueda(180, 384)}${rueda(290, 384)}${rueda(cab + 70, 384)}`
  }
  return `${chasis}<rect x="64" y="128" width="${cab - 76}" height="212" rx="6" fill="#e9ebee"/><rect x="64" y="128" width="${cab - 76}" height="212" rx="6" fill="url(#caja)"/>
${Array.from({ length: 8 }, (_, i) => `<line x1="${96 + i * 56}" y1="134" x2="${96 + i * 56}" y2="334" stroke="#000" stroke-opacity=".07" stroke-width="3"/>`).join('')}
<rect x="64" y="128" width="${cab - 76}" height="14" rx="4" fill="${c}"/>${cabina(cab, c)}${rueda(200, 384)}${rueda(cab + 70, 384)}`
}
export function fotoSVG(tipo: string, color: string, fondo: string, angulo = 0) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><defs>
<radialGradient id="f" cx="${angulo ? 0.3 : 0.62}" cy="0.25" r="0.9"><stop offset="0" stop-color="${fondo}"/><stop offset="1" stop-color="#07080b"/></radialGradient>
<linearGradient id="piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1d23"/><stop offset="1" stop-color="#07080b"/></linearGradient>
<linearGradient id="pin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="0" stop-color="${color}"/><stop offset=".55" stop-color="${color}"/><stop offset="1" stop-color="#000" stop-opacity=".9"/></linearGradient>
<linearGradient id="vid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fb3c8"/><stop offset=".5" stop-color="#2a3442"/><stop offset="1" stop-color="#0d1117"/></linearGradient>
<linearGradient id="caja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<radialGradient id="rin"><stop offset="0" stop-color="#d1d5db"/><stop offset="1" stop-color="#6b7280"/></radialGradient>
<linearGradient id="luz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#CB071D" stop-opacity="0"/><stop offset=".5" stop-color="#F2611D" stop-opacity=".55"/><stop offset="1" stop-color="#CB071D" stop-opacity="0"/></linearGradient>
</defs><rect width="800" height="500" fill="url(#f)"/><rect y="400" width="800" height="100" fill="url(#piso)"/><rect y="398" width="800" height="3" fill="url(#luz)"/>
<ellipse cx="400" cy="432" rx="360" ry="16" fill="#000" opacity=".6"/>
<g>${vehiculoSVG(tipo, color)}</g>
<text x="24" y="482" font-family="Inter,Arial,sans-serif" font-size="15" fill="#fff" opacity=".55">Ilustración referencial · no es fotografía</text></svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

const id = (p: string, n: number) => `${p}-${String(n).padStart(4, '0')}`
const dias = (n: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString() }
const fechaD = (n: number) => dias(n).slice(0, 10)

export function seed() {
  const sucursales = [
    { id: id('suc', 1), nombre: 'IBAMOTORS Av. Simón Bolívar', ciudad: 'Quito', direccion: 'Av. Simón Bolívar', telefono: null, whatsapp: null, activa: true },
  ]
  const perfiles = [
    { id: id('usr', 1), usuario: 'pcifuentes', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Paul Cifuentes', email: 'admin@demo.ec', telefono: null, rol: 'admin', sucursal_id: id('suc', 1), supervisor_id: null, activo: true, meta_mensual: 0 },
    { id: id('usr', 2), usuario: 'wibarra', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'William Ibarra', email: 'gerente@demo.ec', telefono: null, rol: 'gerente', sucursal_id: id('suc', 1), supervisor_id: null, activo: true, meta_mensual: 0 },
    { id: id('usr', 3), usuario: 'ayepez', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Alexandra Yepez', email: 'supervisor@demo.ec', telefono: null, rol: 'supervisor', sucursal_id: id('suc', 1), supervisor_id: null, activo: true, meta_mensual: 0 },
    { id: id('usr', 4), usuario: 'lvillacis', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Liliana Villacis', email: 'asesor1@demo.ec', telefono: null, rol: 'asesor', sucursal_id: id('suc', 1), supervisor_id: id('usr', 3), activo: true, meta_mensual: 120000 },
    { id: id('usr', 5), usuario: 'dgudino', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Diego Gudino', email: 'asesor2@demo.ec', telefono: null, rol: 'asesor', sucursal_id: id('suc', 1), supervisor_id: id('usr', 3), activo: true, meta_mensual: 120000 },
    { id: id('usr', 6), usuario: 'dguaman', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Daniel Guaman', email: 'asesor3@demo.ec', telefono: null, rol: 'asesor', sucursal_id: id('suc', 1), supervisor_id: id('usr', 3), activo: true, meta_mensual: 120000 },
    { id: id('usr', 7), usuario: 'cumplimiento', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Oficial de Cumplimiento (por asignar)', email: 'cumplimiento@demo.ec', telefono: null, rol: 'cumplimiento', sucursal_id: id('suc', 1), supervisor_id: null, activo: true, meta_mensual: null },
    { id: id('usr', 8), usuario: 'facturacion', debe_cambiar: true, clave_hash: null, ultimo_acceso: null, bloqueado: false, nombre: 'Facturación / Caja (por asignar)', email: 'facturacion@demo.ec', telefono: null, rol: 'facturacion', sucursal_id: id('suc', 1), supervisor_id: null, activo: true, meta_mensual: null },
  ]
  const marcas = [
    { id: id('mar', 1), nombre: 'Sinotruk', logo_url: null, activa: true },
  ]
  const modelos = [
    { id: id('mod', 1), marca_id: id('mar', 1), nombre: 'U70', categoria: 'suv' },
    { id: id('mod', 2), marca_id: id('mar', 1), nombre: 'U70B', categoria: 'camioneta' },
    { id: id('mod', 3), marca_id: id('mar', 1), nombre: 'U70 PRO', categoria: 'suv' },
    { id: id('mod', 4), marca_id: id('mar', 1), nombre: '1157', categoria: 'camion' },
    { id: id('mod', 5), marca_id: id('mar', 1), nombre: '1167', categoria: 'camion' },
    { id: id('mod', 6), marca_id: id('mar', 1), nombre: 'T7H-430', categoria: 'camion' },
    { id: id('mod', 7), marca_id: id('mar', 1), nombre: 'C7H-540', categoria: 'camion' },
    { id: id('mod', 8), marca_id: id('mar', 1), nombre: 'Volqueta', categoria: 'camion' },
  ]
  /** Fotos reales enviadas por IBAMOTORS (por modelo). Los demás modelos usan ilustración referencial. */
  const FOTO: Record<number, string> = { 1: fotoU70, 5: foto1167 }
  const FORMA: Record<number, string> = { 6: 'cabezal', 7: 'cabezal', 8: 'volqueta' }
  const V = (n: number, mod: number, version: string, anio: number, precio: number, extra: Row = {}) => {
    const m = modelos[mod - 1]; const colores = ['#D9161F', '#f2f2f2', '#d9dce1', '#F2611D', '#c8ccd2', '#1f4f85']
    const c = colores[n % colores.length], forma = FORMA[mod] ?? m.categoria
    return {
      id: id('veh', n), modelo_id: m.id, sucursal_id: id('suc', 1), version, anio, condicion: 'nuevo', precio, precio_promocion: null, disponibilidad: 'disponible', stock: 1,
      kilometraje: null, color: null, motor: null, potencia: null, transmision: null, traccion: null, combustible: m.categoria === 'camion' ? 'Diésel' : null,
      pasajeros: m.categoria === 'camion' ? 2 : 5, capacidad_carga: null,
      descripcion: 'Modelo Sinotruk comercializado en Ecuador. Precio referencial de mercado (PatioTuerca, diciembre 2026). La disponibilidad, el precio final y la ficha técnica completa se confirman con un asesor de IBAMOTORS.',
      beneficios: ['Financiamiento directo y con entidades aliadas', 'Asesoría para flotas y empresas', 'Precio referencial sujeto a confirmación'],
      ficha_tecnica: {},
      imagenes: [...(FOTO[mod] ? [FOTO[mod]] : []), fotoSVG(forma, c, '#2a2f38'), fotoSVG(forma, c, '#5a1612', 1), fotoSVG(forma, c, '#1f3550')],
      destacado: false, es_ejemplo: true, publicado: true, vistas: Math.floor(40 + (n * 37) % 260), created_at: dias(-n * 3), updated_at: dias(-n), ...extra,
    }
  }
  const vehiculos = [
    V(1, 5, '6 toneladas', 2026, 26800, { destacado: true, capacidad_carga: '6 t', motor: 'Cummins 4 cilindros en línea, diésel', transmision: 'Manual', traccion: '4x2' }),
    V(2, 7, 'Cabezal 48 toneladas', 2026, 99990, { destacado: true, capacidad_carga: '48 t', motor: 'Weichai 12.450 cc, diésel', potencia: '540 HP', transmision: 'Manual', traccion: '6x4' }),
    V(3, 1, 'SUV', 2026, 23990, { destacado: true }),
    V(4, 4, '4.5 toneladas', 2026, 28990, { capacidad_carga: '4.5 t' }),
    V(5, 6, 'Cabezal 45 toneladas', 2026, 58500, { capacidad_carga: '45 t' }),
    V(6, 8, '12 m³', 2026, 98000, { capacidad_carga: '12 m³' }),
    V(7, 2, 'Manual', 2025, 17490, { condicion: 'usado', kilometraje: 20000, transmision: 'Manual' }),
    V(8, 3, 'Automática', 2024, 19900, { condicion: 'usado', kilometraje: 89000, transmision: 'Automática' }),
  ]
  const accesorios = [
    { id: id('acc', 1), nombre: 'Láminas de seguridad', precio: 350, activo: true },
    { id: id('acc', 2), nombre: 'Rastreo satelital 1 año', precio: 420, activo: true },
    { id: id('acc', 3), nombre: 'Kit de pisos y cubre maletero', precio: 180, activo: true },
    { id: id('acc', 4), nombre: 'Barras de techo', precio: 290, activo: true },
    { id: id('acc', 5), nombre: 'Protector de balde', precio: 380, activo: true },
  ]
  const promociones = [
    { id: id('pro', 1), titulo: 'Sinotruk 1167: financiamiento para tu flota (promoción de ejemplo)', descripcion: 'Texto de ejemplo para mostrar el formato. Las condiciones reales las define IBAMOTORS.', imagen_url: vehiculos[0].imagenes[1], vehiculo_id: vehiculos[0].id, inicio: fechaD(-10), fin: fechaD(25), activa: true },
    { id: id('pro', 2), titulo: 'Sinotruk U70: matrícula incluida (promoción de ejemplo)', descripcion: 'Texto de ejemplo para mostrar el formato.', imagen_url: vehiculos[2].imagenes[1], vehiculo_id: vehiculos[2].id, inicio: fechaD(-5), fin: fechaD(30), activa: true },
  ]
  const parametros_financieros = [{ id: 1, tasa_anual: 15.5, plazos: [12, 24, 36, 48, 60, 72], entrada_minima_pct: 20, seguro_anual_pct: 3.5, gastos_matricula: 450, descuento_max_asesor_pct: 3, descuento_max_supervisor_pct: 7, validez_cotizacion_dias: 15, whatsapp_comercial: null, updated_at: dias(-30) }]

  const nombres = [['Carlos', 'Mena'], ['Andrea', 'Salazar'], ['Luis', 'Paredes'], ['María', 'Vélez'], ['Jorge', 'Castillo'], ['Paola', 'Andrade'], ['Diego', 'Torres'], ['Gabriela', 'Ruiz'], ['Fernando', 'Ortiz'], ['Daniela', 'Cevallos'], ['Ricardo', 'Mora'], ['Verónica', 'Espinoza'], ['Transportes', 'Ejemplo S.A.'], ['Agrícola', 'Demo Cía.'], ['Patricio', 'León'], ['Sofía', 'Carrera'], ['Esteban', 'Guerrero'], ['Lucía', 'Benítez'], ['Marco', 'Sánchez'], ['Natalia', 'Pozo'], ['Hugo', 'Navarrete'], ['Karla', 'Jaramillo']]
  const etapas = ['nuevo', 'nuevo', 'nuevo', 'contactado', 'contactado', 'interesado', 'interesado', 'cotizado', 'cotizado', 'negociacion', 'financiamiento', 'reservado', 'ganado', 'ganado', 'ganado', 'ganado', 'seguimiento_futuro', 'perdido', 'perdido', 'perdido', 'cotizado', 'interesado']
  const motivos = ['precio', 'financiamiento', 'competencia', 'decision_personal']
  const ases = [id('usr', 4), id('usr', 5), id('usr', 6)]
  const clientes: Row[] = [], oportunidades: Row[] = [], interacciones: Row[] = [], actividades: Row[] = [], cotizaciones: Row[] = [], ventas: Row[] = [], encuestas: Row[] = []
  nombres.forEach(([n, a], i) => {
    const v = vehiculos[i % vehiculos.length], asesor = ases[i % 3], e = etapas[i], creado = dias(-(i + 1), 9 + (i % 8))
    const cli = { id: id('cli', i + 1), user_id: null, nombres: n, apellidos: a, identificacion: null, telefono: `09900${String(10000 + i).slice(1)}`, email: `${n.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@ejemplo.ec`, ciudad: i % 2 ? 'Guayaquil' : 'Quito', ...(i % 7 === 6 ? {} : desdeParroquia(i % 2 ? '090150' : ['170150', '170155', '170157', '170156', '170184'][i % 5])), calle_principal: i % 7 === 6 ? null : `AV. EJEMPLO ${i + 1}`, numero_casa: i % 7 === 6 ? null : `N${10 + i}-${i * 3}`,
      tipo_vehiculo_interes: modelos.find(m => m.id === v.modelo_id)!.categoria, presupuesto: Math.round(v.precio / 1000) * 1000, forma_pago: i % 3 ? 'credito' : 'contado', plazo_compra: ['Inmediato', '1 a 3 meses', '3 a 6 meses'][i % 3],
      acepta_tratamiento_datos: true, acepta_marketing: i % 4 !== 0, preferencia_contacto: ['whatsapp'], origen: ['web', 'showroom', 'referido', 'redes'][i % 4], asesor_id: asesor, sucursal_id: v.sucursal_id, puntaje_intencion: 0, created_at: creado, updated_at: creado }
    clientes.push(cli)
    const ganado = e === 'ganado', perdido = e === 'perdido' || e === 'seguimiento_futuro'
    const op = { id: id('opo', i + 1), cliente_id: cli.id, vehiculo_id: v.id, asesor_id: asesor, sucursal_id: v.sucursal_id, etapa: e, tipo_solicitud: ['informacion', 'prueba_manejo', 'cotizacion', 'credito', 'visita'][i % 5],
      valor_estimado: v.precio_promocion ?? v.precio, valor_venta: ganado ? (v.precio_promocion ?? v.precio) - 500 : null, motivo_perdida: perdido ? motivos[i % 4] : null,
      detalle_perdida: perdido ? ['Encontró precio menor en otro concesionario (ejemplo)', 'Crédito no aprobado (ejemplo)', 'Compró otra marca (ejemplo)', 'Pospone la compra (ejemplo)'][i % 4] : null,
      fecha_recontacto: perdido ? fechaD(i % 2 ? 2 : 20) : null, proxima_actividad: ['nuevo', 'contactado', 'interesado', 'cotizado', 'negociacion'].includes(e) ? dias(i % 4 === 0 ? -1 : (i % 5) + 1, 10 + (i % 6)) : null,
      mensaje: i % 3 === 0 ? '¿Tienen disponibilidad en color blanco? (mensaje de ejemplo)' : null, created_at: creado, updated_at: e === 'nuevo' && i === 0 ? dias(-3) : dias(-(i % 5)), cerrada_at: ganado || e === 'perdido' ? dias(-(i % 6)) : null }
    oportunidades.push(op)
    interacciones.push({ id: id('int', i * 10 + 1), oportunidad_id: op.id, cliente_id: cli.id, usuario_id: null, tipo: 'sistema', detalle: 'Solicitud web: ' + op.tipo_solicitud, created_at: creado })
    if (e !== 'nuevo') interacciones.push({ id: id('int', i * 10 + 2), oportunidad_id: op.id, cliente_id: cli.id, usuario_id: asesor, tipo: 'llamada', detalle: 'Primer contacto: interesado en versión automática, consulta financiamiento (ejemplo).', created_at: dias(-i, 11) })
    if (['cotizado', 'negociacion', 'financiamiento', 'reservado', 'ganado'].includes(e)) {
      interacciones.push({ id: id('int', i * 10 + 3), oportunidad_id: op.id, cliente_id: cli.id, usuario_id: asesor, tipo: 'whatsapp', detalle: 'Envió cotización y fotos del vehículo (ejemplo).', created_at: dias(-i + 1, 15) })
      const total = (v.precio_promocion ?? v.precio) + 450 + Math.round(v.precio * 0.035)
      cotizaciones.push({ id: id('cot', i + 1), numero: 1000 + i, oportunidad_id: op.id, cliente_id: cli.id, vehiculo_id: v.id, asesor_id: asesor, precio_base: v.precio_promocion ?? v.precio, accesorios: i % 2 ? [{ nombre: 'Láminas de seguridad', precio: 350 }] : [],
        descuento_pct: i % 3 === 0 ? 2 : 0, seguro: Math.round(v.precio * 0.035), gastos_adicionales: 450, total, forma_pago: cli.forma_pago, entrada: Math.round(total * 0.3), plazo_meses: cli.forma_pago === 'credito' ? 48 : null, tasa_anual: cli.forma_pago === 'credito' ? 15.5 : null,
        cuota_mensual: cli.forma_pago === 'credito' ? Math.round(total * 0.7 * 0.02808 * 100) / 100 : null, condiciones: 'Precio incluye IVA. Entrega sujeta a disponibilidad. (ejemplo)', estado: ganado ? 'aceptada' : i === 8 ? 'emitida' : 'enviada', valida_hasta: fechaD(i === 20 ? -2 : 12), created_at: dias(-i + 1, 16) })
    }
    if (ganado) {
      const vt = { id: id('ven', i + 1), oportunidad_id: op.id, cliente_id: cli.id, vehiculo_id: v.id, asesor_id: asesor, sucursal_id: v.sucursal_id, valor: op.valor_venta, vin: null, placa: i % 2 ? 'PDX-0000' : null, fecha_venta: fechaD(-(i % 6)), fecha_entrega: fechaD(i % 2 ? -2 : 4), garantia_hasta: fechaD(3 * 365), proximo_mantenimiento: fechaD(i % 2 ? 20 : 150), created_at: dias(-(i % 6)) }
      ventas.push(vt)
      if (i % 2) encuestas.push({ id: id('enc', i), venta_id: vt.id, puntaje: 9 + (i % 2), comentario: 'Buena atención (ejemplo)', created_at: dias(-1) })
    }
    if (op.proxima_actividad) actividades.push({ id: id('act', i + 1), oportunidad_id: op.id, cliente_id: cli.id, asesor_id: asesor, sucursal_id: v.sucursal_id, tipo: ['seguimiento', 'prueba_manejo', 'llamada', 'visita', 'videollamada'][i % 5], titulo: ['Seguimiento de cotización', 'Prueba de manejo', 'Llamada de seguimiento', 'Visita al concesionario', 'Videollamada de presentación'][i % 5], inicio: op.proxima_actividad, fin: null, estado: 'programada', notas: null, created_at: creado })
  })
  // Cliente simulado pedido por gerencia para ver la Hoja de Negociación completa (datos ficticios).
  {
    const v = vehiculos[1], asesor = id('usr', 4), creado = dias(-12, 10)
    const cli = { id: id('cli', 99), user_id: null, nombres: 'Paul', apellidos: 'Cifuentes', identificacion: '1719876540', telefono: '0990009999', email: 'paul.cifuentes@ejemplo.ec', ciudad: 'Quito', ...desdeParroquia('170150'), sector: 'IÑAQUITO', calle_principal: 'AV. AMAZONAS', numero_casa: 'N36-99', calle_secundaria: 'NACIONES UNIDAS', referencia: 'EDIFICIO DE SIMULACIÓN',
      tipo_vehiculo_interes: 'camion', presupuesto: 100000, forma_pago: 'credito', plazo_compra: 'Inmediato', acepta_tratamiento_datos: true, acepta_marketing: true, preferencia_contacto: ['whatsapp'], origen: 'showroom', asesor_id: asesor, sucursal_id: v.sucursal_id, puntaje_intencion: 0, created_at: creado, updated_at: creado }
    clientes.push(cli)
    const op = { id: id('opo', 99), cliente_id: cli.id, vehiculo_id: v.id, asesor_id: asesor, sucursal_id: v.sucursal_id, etapa: 'reservado', tipo_solicitud: 'cotizacion', valor_estimado: v.precio, valor_venta: null, motivo_perdida: null, detalle_perdida: null,
      fecha_recontacto: null, proxima_actividad: dias(2, 10), mensaje: 'Necesito un cabezal para mi empresa de transporte (simulación).', created_at: creado, updated_at: dias(0, 9), cerrada_at: null }
    oportunidades.push(op)
    interacciones.push({ id: id('int', 991), oportunidad_id: op.id, cliente_id: cli.id, usuario_id: asesor, tipo: 'reunion', detalle: 'Prueba de manejo y negociación en showroom. Acepta cotización con crédito (simulación).', created_at: dias(-3, 11) })
    interacciones.push({ id: id('int', 992), oportunidad_id: op.id, cliente_id: cli.id, usuario_id: asesor, tipo: 'nota', detalle: 'Reserva de $5.000 recibida (simulación).', created_at: dias(-1, 16) })
    cotizaciones.push({ id: id('cot', 99), numero: 1099, oportunidad_id: op.id, cliente_id: cli.id, vehiculo_id: v.id, asesor_id: asesor, precio_base: v.precio, accesorios: [{ nombre: 'Tropicalización y kit de seguridad', precio: 1200 }],
      descuento_pct: 2, seguro: 3500, gastos_adicionales: 450, total: 103146, forma_pago: 'credito', entrada: 35000, plazo_meses: 36, tasa_anual: 15.5, cuota_mensual: 2390.12, condiciones: 'Simulación para presentación.', estado: 'aceptada', valida_hasta: fechaD(10), created_at: dias(-4, 16) })
    actividades.push({ id: id('act', 99), oportunidad_id: op.id, cliente_id: cli.id, asesor_id: asesor, sucursal_id: v.sucursal_id, tipo: 'visita', titulo: 'Firma de documentos y entrega', inicio: op.proxima_actividad, fin: null, estado: 'programada', notas: null, created_at: creado })
  }
  return { sucursales, perfiles, marcas, modelos, vehiculos, accesorios, promociones, parametros_financieros, clientes, oportunidades, interacciones, actividades, cotizaciones, ventas, encuestas, solicitudes_servicio: [], campanas: [], favoritos: [], vistas_vehiculo: [], auditoria: [] } as Record<string, Row[]>
}
