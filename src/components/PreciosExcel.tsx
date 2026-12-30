import { useState } from 'react'
import { supabase, DEMO } from '../lib/supabase'
import type { Vehiculo } from '../lib/types'
import { Modal, useToast } from './ui'
import { errMsg, nombreVehiculo, usd } from '../lib/format'

interface Cambio { v: Vehiculo; d: Partial<Vehiculo>; texto: string[] }
const COLS = ['Código', 'Vehículo', 'Precio USD', 'Precio promoción', 'Stock', 'Publicar (SI/NO)']
type Celda = string | number | boolean | Date | null | undefined

/** Número o null si está vacío; NaN si no se entiende. Acepta 23990, "23.990,00" y "$23,990.00". */
function numero(c: Celda): number | null {
  if (c == null || c === '') return null
  if (typeof c === 'number') return c
  let t = String(c).replace(/[^\d.,-]/g, '')
  const dec = t.match(/[.,](\d{1,2})$/)
  t = dec ? t.slice(0, -dec[0].length).replace(/[.,]/g, '') + '.' + dec[1] : t.replace(/[.,]/g, '')
  return t ? Number(t) : NaN
}

/** Precios y stock en bloque: se descarga la lista en Excel, se llena y se vuelve a subir. Muestra los cambios antes de aplicarlos. */
export default function PreciosExcel({ vehiculos, alGuardar }: { vehiculos: Vehiculo[]; alGuardar: () => void }) {
  const toast = useToast()
  const [cambios, setCambios] = useState<Cambio[] | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)

  async function descargar() {
    const { default: escribir } = await import('write-excel-file/browser')
    const filas = vehiculos.map(v => [v.id, nombreVehiculo(v), Number(v.precio) > 0 ? Number(v.precio) : null, v.precio_promocion != null ? Number(v.precio_promocion) : null, v.stock, v.publicado ? 'SI' : 'NO'].map(value => (value === null ? null : { value })))
    const libro = escribir([COLS.map(value => ({ value, fontWeight: 'bold' as const })), ...filas], { columns: [{ width: 38 }, { width: 48 }, { width: 14 }, { width: 18 }, { width: 10 }, { width: 18 }] })
    const nombre = 'Precios_y_stock_IBAMOTORS.xlsx'
    if (!DEMO) return libro.toFile(nombre)
    // En la vista previa publicada como artefacto las descargas pasan por el visor
    const claude = (window as unknown as { claude?: { use?: (n: string) => Promise<{ save: (x: { filename: string; data: Blob }) => Promise<unknown> } | null> } }).claude
    const visor = await claude?.use?.('downloads')
    if (visor) await visor.save({ filename: nombre, data: await libro.toBlob() }); else await libro.toFile(nombre)
  }
  async function leer(f: File) {
    try {
      const { readSheet } = await import('read-excel-file/browser')
      const filas = (await readSheet(f)) as Celda[][]
      if (String(filas[0]?.[0]).trim() !== COLS[0]) throw new Error('Use la lista descargada con el botón "Descargar lista"')
      const cs: Cambio[] = [], es: string[] = []
      filas.slice(1).forEach((r, i) => {
        if (!r.some(c => c != null && c !== '')) return
        const v = vehiculos.find(x => x.id === String(r[0] ?? '').trim()), fila = `Fila ${i + 2}`
        if (!v) return es.push(`${fila}: el código no corresponde a ningún vehículo`)
        const [precio, promo, stock] = [numero(r[2]), numero(r[3]), numero(r[4])], d: Partial<Vehiculo> = {}, texto: string[] = []
        if ([precio, promo, stock].some(n => n !== null && !(n >= 0)) || (stock !== null && !Number.isInteger(stock))) return es.push(`${fila} (${nombreVehiculo(v)}): hay un número no válido`)
        const final = precio ?? Number(v.precio)
        if (promo !== null && promo > 0 && promo >= final) return es.push(`${fila} (${nombreVehiculo(v)}): la promoción debe ser menor que el precio`)
        if (precio !== null && precio !== Number(v.precio)) { d.precio = precio; texto.push(`Precio ${usd(v.precio)} → ${usd(precio)}`) }
        const pAntes = v.precio_promocion != null ? Number(v.precio_promocion) : null, pNueva = promo || null
        if (pNueva !== pAntes) { d.precio_promocion = pNueva; texto.push(pNueva ? `Promoción ${usd(pNueva)}` : 'Sin promoción') }
        if (stock !== null && stock !== v.stock) {
          d.stock = stock; texto.push(`Stock ${v.stock} → ${stock}`)
          if (stock > 0 && v.disponibilidad === 'bajo_pedido') { d.disponibilidad = 'disponible'; texto.push('Pasa a Disponible') }
        }
        const pub = String(r[5] ?? '').trim().toUpperCase(), publicar = /^S[IÍ]$/.test(pub) ? true : pub === 'NO' ? false : v.publicado
        if (publicar && !(final > 0)) es.push(`${fila} (${nombreVehiculo(v)}): no se publica porque no tiene precio`)
        else if (publicar !== v.publicado) { d.publicado = publicar; texto.push(publicar ? 'Se publica en el sitio' : 'Se retira del sitio') }
        if (texto.length) cs.push({ v, d, texto })
      })
      setErrores(es); setCambios(cs)
    } catch (e) { toast(errMsg(e), 'error') }
  }
  async function aplicar() {
    if (!cambios) return
    setOcupado(true); let ok = 0; const es: string[] = []
    for (const c of cambios) {
      const { data, error } = await supabase.from('vehiculos').update({ ...c.d, updated_at: new Date().toISOString() }).eq('id', c.v.id).select('id')
      if (error || !data?.length) es.push(`${nombreVehiculo(c.v)}: ${error ? errMsg(error) : 'su perfil no permite el cambio'}`); else ok++
    }
    setOcupado(false); alGuardar()
    if (es.length) { setErrores(es); setCambios([]) } else setCambios(null)
    toast(ok === 1 ? '1 vehículo actualizado' : `${ok} vehículos actualizados`, es.length ? 'error' : 'ok')
  }
  return (
    <>
      <button className="btn-outline" onClick={() => descargar().catch(e => toast(errMsg(e), 'error'))}>Descargar lista (Excel)</button>
      <label className="btn-outline cursor-pointer">Subir precios y stock<input type="file" accept=".xlsx" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) leer(f) }} /></label>
      <Modal abierto={!!cambios} onClose={() => !ocupado && setCambios(null)} titulo="Revisar cambios de precios y stock" ancho="max-w-2xl">
        <div className="space-y-3 text-sm">
          {errores.length > 0 && <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-amber-900">{errores.map(e => <li key={e}>{e}</li>)}</ul>}
          {cambios?.length ? <>
            <ul className="divide-y">{cambios.map(c => <li key={c.v.id} className="py-2"><b>{nombreVehiculo(c.v)}</b><div className="text-gray-600">{c.texto.join(' · ')}</div></li>)}</ul>
            <button className="btn-primary w-full" disabled={ocupado} onClick={aplicar}>{ocupado ? 'Aplicando…' : `Aprobar ${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'}`}</button>
          </> : <p>No hay cambios por aplicar.</p>}
        </div>
      </Modal>
    </>
  )
}
