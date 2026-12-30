/* Convierte el texto de un catálogo en los campos del inventario, solo con reglas (sin IA). */
import type { Categoria } from '../types'
import type { Lectura, Pagina, Tramo } from './leerPdf'

export interface Borrador {
  marca: string; modelo: string; categoria: Categoria | ''; version: string; anio: number | null
  motor: string; potencia: string; transmision: string; traccion: string; combustible: string
  pasajeros: number | null; capacidad_carga: string; descripcion: string; beneficios: string[]; ficha_tecnica: Record<string, string>
  avisos: string[]
}

export const clave = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const SEP = ' · '

// Nombre con el que se guarda cada sección de la ficha
const SECCIONES: [RegExp, string][] = [
  [/^CABINA/, 'Cabina'], [/^MOTOR/, 'Motor'], [/^(SISTEMAS?DE)?TRANSMISION$/, 'Transmisión'], [/^EMBRAGUE$/, 'Embrague'], [/^(SISTEMAS?DE)?SUSPENSION$/, 'Suspensión'],
  [/^PESOS?(Y|$)/, 'Pesos y capacidades'], [/^(SISTEMAS?DE)?FRENOS?$/, 'Frenos'], [/^EQUIPAMIENTO/, 'Equipamiento'], [/^(SISTEMAS?DE)?CHASIS$/, 'Chasis'],
  [/^APARIENCIA$/, 'Equipamiento'], [/^COLORES$/, 'Colores'], [/^(SISTEMAS?DE)?SEGURIDAD$/, 'Seguridad'], [/^SISTEMAS?DEINYECCION$/, 'Inyección'], [/^PARAMETROS$/, 'Dimensiones y capacidades'],
  [/^(DIMENSIONES|CAPACIDADES|MEDIDAS)/, 'Dimensiones y capacidades'], [/^TECNOLOGIA$/, 'Tecnología'], [/^(SISTEMAS?DE)?DIRECCION$/, 'Dirección'],
  [/^(EXTERIOR|INTERIOR|CONFORT)$/, 'Equipamiento'], [/^(SISTEMAELECTRICO|ELECTRICO)$/, 'Sistema eléctrico'], [/^(LLANTAS|NEUMATICOS)$/, 'Neumáticos'],
]
const DIM: Record<string, string> = { WB: 'Distancia entre ejes (WB)', OL: 'Largo total (OL)', OH: 'Alto total (OH)', OW: 'Ancho total (OW)', CL: 'Largo carrozable (CL)' }
const NO_ES_MODELO = /^(SINOT|INOTR|NOTRUK|VEHI|EHIC|IBAM|BAMOT|MOTORS|SERIE|FULL|TURBO|DIESEL|CAMION|TON|HP)/

/** "S E R I E 1 0 0" → "SERIE100"; el resto queda igual. */
const juntar = (t: string) => (/^(\S\s+){2,}\S$/.test(t.trim()) || /^\S(\s\S)+$/.test(t.trim()) ? t.replace(/\s+/g, '') : t.replace(/\s+/g, ' ').trim())
const pulir = (t: string) => t.replace(/\s+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/^LL(?=[a-z])/, 'Ll').replace(/\bAy C\b/, 'A y C').replace(/posterioress/g, 'posteriores')
  .replace(/\bNM ?[Q@O©]/g, 'NM @').replace(/\brom\b/g, 'rpm').replace(/(\d{3,4}) (\d{4} rpm)/, '$1 - $2').replace(/\(4x4 4x2\)/, '(4x4 / 4x2)').replace(/^(\d+[.,]\d+):$/, '$1:1').replace(/^4 x (\d)$/, '4x$1').replace(/[’']{2}/g, '"').trim()
const continua = (t: string) => /^(\(?[a-záéíóúñ]|\([A-ZÁÉÍÓÚÑ][a-z])/.test(t)
const mediana = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0

interface Bloque { x: number; y0: number; y1: number; t: string }
interface Seccion { nombre: string; filas: [string, string][]; items: { t: string; versiones?: Record<string, boolean> }[] }

function unir(tramos: Tramo[], ocr: boolean) {
  const out: Tramo[] = []
  for (const t of [...tramos].sort((a, b) => a.x - b.x)) {
    const previo = out.filter(r => r.f === t.f && Math.abs((r.y - r.h / 2) - (t.y - t.h / 2)) < (ocr ? 0.6 : 0.2) * Math.max(Math.min(r.h, t.h), 5))
      .map(r => ({ r, d: t.x - (r.x + r.w) })).filter(({ d }) => d > (ocr ? -16 : -4) && d < (ocr ? 8.5 : 1.8 * t.h)).sort((a, b) => a.d - b.d)[0]?.r
    if (previo && !/^4\s*x\s*[24]$/i.test(t.t.trim())) {
      previo.t += ' ' + t.t; const b = Math.max(previo.y, t.y), a = Math.min(previo.y - previo.h, t.y - t.h)
      previo.w = t.x + t.w - previo.x; previo.y = ocr ? b : previo.y; previo.h = ocr ? b - a : previo.h
    } else out.push({ ...t })
  }
  return out
}

/** Une los renglones que son continuación del anterior ("de doble acción", "(aluminio)"). */
function agrupar(rs: Tramo[]): Bloque[] {
  const out: Bloque[] = []
  for (const r of [...rs].sort((a, b) => a.y - b.y)) {
    const u = out[out.length - 1], t = juntar(r.t), cy = r.y - r.h / 2
    if (u && cy - u.y1 < 16 && (continua(t) || /[@,]$|\bNM ?Q$/.test(u.t))) { u.t += ' ' + t; u.y1 = cy } else out.push({ x: r.x, y0: cy, y1: cy, t })
  }
  return out
}

function leerSecciones(p: Pagina): Seccion[] {
  const pie = Math.min(p.alto, ...p.tramos.filter(t => /tel[eé]fono|^av\.? sim[oó]n/i.test(t.t)).map(t => t.y - 14))
  const runs = unir(p.tramos.filter(t => t.y < pie), p.ocr)
  const anchoLetra = (r: Tramo) => r.w / Math.max(juntar(r.t).length, 1)
  const base = mediana(runs.filter(r => r.t.length > 8).map(anchoLetra))
  const titulos = runs.flatMap(r => {
    if (anchoLetra(r) < base * 1.13 || r.y < 50) return []
    const s = SECCIONES.find(([re]) => re.test(clave(r.t)))
    return s ? [{ r, nombre: s[1] }] : []
  })
  if (!titulos.length) return []
  const cols: number[] = []
  for (const x of titulos.map(t => t.r.x).sort((a, b) => a - b)) if (!cols.length || x - cols[cols.length - 1] > 100) cols.push(x)
  const colDe = (x: number) => { let c = 0; cols.forEach((v, i) => { if (x >= v - 14) c = i }); return c }
  const esTitulo = new Set(titulos.map(t => t.r))
  const fuera = (r: Tramo) => esTitulo.has(r) || /^(OH|OW|WB|OL|CL)\S?$/i.test(r.t.trim()) || (r.t.match(/\d[\d.,]*\s*mm/gi)?.length ?? 0) >= 3

  const secciones = titulos.map(({ r: t, nombre }): Seccion => {
    const c = colDe(t.x)
    const fin = Math.min(p.alto, ...titulos.filter(o => o.r.y > t.y + 2 && colDe(o.r.x) === c).map(o => o.r.y - o.r.h))
    const dentro = runs.filter(r => !fuera(r) && colDe(r.x) === c && r.y > t.y + 2 && r.y - r.h / 2 < fin)
    const vers = dentro.filter(r => /^4\s*x\s*[24]$/i.test(r.t.trim()) && r.y - t.y < 32)
    const conVersiones = vers.length === 2 && p.marcado
    const resto = conVersiones ? dentro.filter(r => !vers.includes(r)) : dentro
    if (!resto.length || nombre === 'Colores') return { nombre, filas: [], items: [] }
    const izq = Math.min(...resto.map(r => r.x))
    const rotulos = agrupar(resto.filter(r => r.x < izq + 14)), valores = agrupar(resto.filter(r => r.x >= izq + 14))
    const pares = rotulos.map(b => ({ b, v: [] as string[] }))
    for (const v of valores) {
      const cy = (v.y0 + v.y1) / 2
      const cerca = pares.map(q => ({ q, d: Math.abs((q.b.y0 + q.b.y1) / 2 - cy) })).sort((a, b) => a.d - b.d)[0]
      if (cerca && cerca.d < 15) cerca.q.v.push(v.t)
    }
    const s: Seccion = { nombre, filas: [], items: [] }
    let ultimo = t.y
    for (const { b, v } of pares) {
      if (b.y0 - ultimo > 45) break // logotipos o dibujos al pie de la columna
      ultimo = b.y1
      const pegado = !v.length && b.t.match(/^(.+\((?:L|mm|kg|Tn)\))\s*(\d.*)$/i) // "…combustible (L)55"
      if (pegado) s.filas.push([pulir(pegado[1]), pulir(pegado[2])])
      else if (v.length && !conVersiones) s.filas.push([pulir(b.t), pulir(v.join(' '))])
      else if (b.t.length > 2) {
        const it: Seccion['items'][number] = { t: pulir(b.t) }
        if (conVersiones) {
          it.versiones = {}
          for (const h of vers) { let si = false; for (let y = b.y0 - 1; y <= b.y1 + 1; y += 1) si ||= p.marcado!(h.x + h.w / 2, y); it.versiones[h.t.replace(/\s/g, '').toLowerCase()] = si }
        }
        s.items.push(it)
      }
    }
    return s
  })

  const mm = runs.flatMap(r => { const m = r.t.match(/\d[\d.,]*\s*mm/gi); return m && m.length >= 3 ? m : [] })
  const med = p.medidas
  if (med && mm.length === med.length) secciones.push({ nombre: 'Dimensiones y capacidades', filas: mm.flatMap((v, i): [string, string][] => (DIM[med[i]] ? [[DIM[med[i]], v]] : [])), items: [] })
  return secciones
}

function leerTitulo(p: Pagina) {
  const arriba = unir(p.tramos.filter(t => t.y < p.alto * 0.13 && t.x < p.ancho * 0.6), p.ocr)
  const alto = Math.max(0, ...arriba.map(r => r.h))
  return arriba.filter(r => r.h > alto * 0.7).sort((a, b) => a.y - a.h / 2 - (b.y - b.h / 2) || a.x - b.x).map(r => juntar(r.t)).join(' ').replace(/\s+/g, ' ')
}

export function interpretar(l: Lectura, modelosConocidos: string[] = []): Borrador[] {
  const fichas = l.paginas.map(p => ({ p, s: leerSecciones(p) })).filter(x => x.s.length)
  const secciones = fichas.flatMap(x => x.s)
  const titulo = fichas.length ? leerTitulo(fichas[0].p) : ''
  const todo = `${titulo} ${l.portada} ${l.paginas.flatMap(p => p.tramos.map(t => t.t)).join(' ')}`
  const avisos: string[] = []
  const ficha: Record<string, string> = {}
  for (const s of secciones) for (const [k, v] of s.filas) {
    const sec = /^voltaje/i.test(k) ? 'Sistema eléctrico' : s.nombre
    ficha[`${sec}${SEP}${k.replace(/:/g, '')}`] = v
  }
  const buscar = (sec: string, re: RegExp) => Object.entries(ficha).find(([k]) => { const [a, b] = k.split(SEP); return (!sec || a === sec) && re.test(b) })
  const val = (sec: string, re: RegExp) => buscar(sec, re)?.[1] ?? ''

  // ---- Modelo y versión ----
  const marca = /sinotr/i.test(clave(todo)) ? 'Sinotruk' : ''
  let modelo = '', version = ''
  const serie = titulo.match(/SERIE\s*(\d+)\s*-\s*(\w+)/i), ton = titulo.match(/(\d+(?:[.,]\d+)?)\s*TON/i), hp = titulo.match(/(\d{2,3})\s*HP/i)
  const limpio = titulo.replace(/especificaciones|sinotruc?k|\b(camioneta|cami[oó]n|suv)\b/gi, '').replace(/\s+/g, ' ').trim()
  const conocido = [...modelosConocidos].sort((a, b) => b.length - a.length).find(m => m.length > 2 && ` ${limpio.toUpperCase()} ${l.portada.toUpperCase()} `.includes(` ${m.toUpperCase()} `))
  if (serie) { modelo = serie[2]; version = [ton && `${ton[1]} toneladas`, hp && `${hp[1]} HP`].filter(Boolean).join(' ') }
  else {
    const cod = limpio.match(/^([A-Z]+\d[\w-]*(?:\s+PRO)?)\b\s*(.*)$/i) // U70 FULL, T7H-430…
    if (cod) { modelo = cod[1]; version = cod[2] }
    else {
      const w = l.portada.split(/\s+/).filter(x => /^[A-ZÁÉÍÓÚÑ]{4,}$/.test(x) && !NO_ES_MODELO.test(x))
      if (w.length) { const x = w.sort((a, b) => b.length - a.length)[0]; modelo = x[0] + x.slice(1).toLowerCase() }
      version = limpio
    }
    if (conocido && clave(conocido) !== clave(modelo)) { modelo = conocido; version = limpio.replace(new RegExp(conocido.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim() }
  }
  const anio = Number(l.portada.match(/\b(20[2-4]\d)\b/)?.[1] ?? titulo.match(/\b(20[2-4]\d)\b/)?.[1]) || null

  // ---- Campos del inventario ----
  const pot = buscar('', /^potencia/i), nPot = pot?.[1].match(/\d[\d.,]*/g) ?? []
  const potencia = pot ? (/rpm/i.test(pot[0]) && nPot[1] ? `${nPot[0]} HP a ${nPot[1]} rpm` : nPot[0] ? `${nPot[0]} HP` : pot[1]) : hp ? `${hp[1]} HP` : ''
  const cil = val('Motor', /^cilindraje/i), nCil = val('Motor', /cilindros$/i) || val('Motor', /^tipo$/i).split(',')[0]
  const motor = [val('Motor', /^modelo$/i), cil, nCil.replace(/^(\d+) en /, '$1 cilindros en ')].filter(Boolean).join(', ').replace(/\.,/g, ',')
  const transmision = [val('Transmisión', /^tipo$/i), val('Transmisión', /^n[uú]mero de (marchas|velocidades)/i)].filter(Boolean).join(', ')
  const combustible = val('', /^(tipo de )?combustible$/i) || (/common ?rail|crdi|di[eé]sel/i.test(todo) ? 'Diésel' : '')
  const carga = buscar('', /^capacidad de carga(?! eje)/i)
  const capacidad_carga = carga ? (/\d\s*(kg|t)/i.test(carga[1]) ? carga[1] : `${carga[1]}${/\(kg\)/i.test(carga[0]) ? ' kg' : ''}`) : ton ? `${ton[1]} t` : ''
  const pasajeros = Number(val('', /^(asientos|pasajeros|n[uú]mero de (asientos|pasajeros))$/i).match(/^\d+/)?.[0]) || null
  const categoria: Categoria | '' = /camioneta|pick ?up|\bbalde\b/i.test(todo) ? 'camioneta' : ton || /peso bruto vehicular|\bcabezal\b|volqueta/i.test(todo) ? 'camion' : /filas de asientos|\bsuv\b/i.test(todo) ? 'suv' : ''

  const items = secciones.flatMap(s => s.items)
  const versiones = [...new Set(items.flatMap(i => Object.keys(i.versiones ?? {})))].sort()
  const TIPO: Record<string, string> = { camion: 'Camión', camioneta: 'Camioneta', suv: 'SUV', auto: 'Auto' }

  if (!secciones.length) avisos.push('No se reconoció la ficha técnica: complete los datos a mano o revise el PDF.')
  if (fichas.some(f => f.p.ocr)) avisos.push('El texto de este PDF está dibujado y se leyó con reconocimiento óptico: revise los números.')
  if (!modelo) avisos.push('No se encontró el nombre del modelo.')
  if (!anio) avisos.push('El PDF no indica el año.')
  if (!categoria) avisos.push('No se pudo determinar el tipo de vehículo.')
  if (versiones.length) avisos.push(`El PDF describe ${versiones.length} versiones (${versiones.join(' y ')}): se crea una por cada una.`)

  return (versiones.length ? versiones : ['']).map(ver => {
    const traccion = (ver || val('Transmisión', /^tracci[oó]n$/i) || val('Motor', /^tracci[oó]n$/i)).replace(/\s/g, '')
    const v = [version, ver].filter(Boolean).join(' ') || 'Estándar'
    return {
      marca, modelo, categoria, version: v, anio, motor, potencia, transmision, traccion, combustible, pasajeros, capacidad_carga,
      descripcion: describir(TIPO[categoria] ?? 'Vehículo', { marca, modelo, version: v, motor, potencia, transmision, traccion, combustible, capacidad_carga, pasajeros }),
      beneficios: [...new Set(items.filter(i => !ver || !i.versiones || i.versiones[ver]).map(i => i.t))], ficha_tecnica: { ...ficha }, avisos: [...avisos],
    }
  })
}

function describir(tipo: string, d: Pick<Borrador, 'marca' | 'modelo' | 'version' | 'motor' | 'potencia' | 'transmision' | 'traccion' | 'combustible' | 'capacidad_carga' | 'pasajeros'>) {
  const p = [
    d.motor && `motor ${d.motor}`, d.potencia && `potencia de ${d.potencia}`, d.transmision && `transmisión ${d.transmision[0].toLowerCase()}${d.transmision.slice(1)}`,
    d.traccion && `tracción ${d.traccion}`, d.combustible && `combustible ${d.combustible}`, d.capacidad_carga && `capacidad de carga de ${d.capacidad_carga}`, d.pasajeros && `${d.pasajeros} asientos`,
  ].filter(Boolean)
  return `${tipo} ${d.marca} ${d.modelo} ${d.version}`.replace(/\s+/g, ' ') + (p.length ? `: ${p.join('; ')}.` : '.')
}
