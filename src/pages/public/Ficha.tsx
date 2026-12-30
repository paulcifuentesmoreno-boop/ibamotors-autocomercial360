import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useParametros, useQuery, VEH_SELECT } from '../../lib/data'
import type { Vehiculo } from '../../lib/types'
import { DISPONIBILIDAD } from '../../lib/types'
import { Cargando, Modal } from '../../components/ui'
import { usd, nombreVehiculo, waLink } from '../../lib/format'
import { SolicitudForm, TITULOS, type TipoSolicitud } from '../../components/SolicitudForm'
import { SimuladorBox } from './Simulador'
import { useListaLocal } from '../../lib/local'

export default function Ficha() {
  const { id } = useParams()
  const p = useParametros()
  const fav = useListaLocal('favoritos'), cmp = useListaLocal('comparar', 3)
  const { data: v, cargando } = useQuery<Vehiculo>(() => supabase.from('vehiculos').select(VEH_SELECT).eq('id', id!).maybeSingle(), [id])
  const [img, setImg] = useState(0)
  const [modal, setModal] = useState<TipoSolicitud | null>(null)
  useEffect(() => { if (id) supabase.rpc('registrar_vista', { v: id }) }, [id])
  if (cargando) return <Cargando />
  if (!v) return <div className="p-10 text-center">Vehículo no encontrado. <Link to="/catalogo" className="text-navy underline">Volver al catálogo</Link></div>
  const precio = v.precio_promocion ?? v.precio
  const d = DISPONIBILIDAD[v.disponibilidad]
  const specs: [string, string | number | null][] = [
    ['Año', v.anio], ['Condición', v.condicion === 'usado' ? 'Usado' : 'Nuevo'], ['Kilometraje', v.kilometraje != null ? `${v.kilometraje.toLocaleString('es-EC')} km` : null],
    ['Motor', v.motor], ['Potencia', v.potencia], ['Transmisión', v.transmision], ['Tracción', v.traccion], ['Combustible', v.combustible],
    ['Pasajeros', v.pasajeros], ['Capacidad de carga', v.capacidad_carga], ['Color', v.color],
  ]
  // Los datos importados del catálogo vienen como "Sección · Dato" y se muestran agrupados
  const secciones: Record<string, [string, string][]> = {}
  for (const [k, val] of Object.entries(v.ficha_tecnica || {}).sort(([a], [b]) => a.localeCompare(b, 'es'))) {
    const i = k.indexOf(' · ')
    if (i > 0) (secciones[k.slice(0, i)] ??= []).push([k.slice(i + 3), val]); else specs.push([k, val])
  }
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link to="/catalogo" className="text-sm text-gray-500 hover:text-ink">← Catálogo</Link>
      {v.es_ejemplo && <div className="mt-3 rounded-lg bg-yellow-100 p-3 text-sm text-yellow-900">Precio referencial de mercado en Ecuador (PatioTuerca, diciembre 2026). No es inventario confirmado de IBAMOTORS; la foto es una ilustración hasta cargar las fotografías oficiales.</div>}
      <div className="mt-4 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="overflow-hidden rounded-2xl bg-ink">
            {v.imagenes?.length ? <img src={v.imagenes[img]} alt={nombreVehiculo(v)} className="aspect-[16/10] w-full object-cover" /> : <div className="flex aspect-[16/10] items-center justify-center text-white/50">Sin fotografías</div>}
          </div>
          {v.imagenes?.length > 1 && <div className="mt-2 flex gap-2 overflow-x-auto">{v.imagenes.map((u, i) => <button key={u} onClick={() => setImg(i)} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${i === img ? 'border-navy' : 'border-transparent'}`}><img src={u} alt="" className="h-full w-full object-cover" /></button>)}</div>}
          {v.descripcion && <p className="mt-6 whitespace-pre-line text-gray-700">{v.descripcion}</p>}
          {v.beneficios?.length > 0 && (<div className="mt-6"><h2 className="mb-2 text-lg font-semibold">Equipamiento y beneficios</h2><ul className="grid gap-2 sm:grid-cols-2">{v.beneficios.map(b => <li key={b} className="flex gap-2 text-sm"><span className="text-navy">✓</span>{b}</li>)}</ul></div>)}
          <h2 className="mb-2 mt-8 text-lg font-semibold">Ficha técnica</h2>
          <div className="card divide-y">{specs.filter(([, val]) => val != null && val !== '').map(([k, val]) => <div key={k} className="flex justify-between px-4 py-2 text-sm"><span className="text-gray-500">{k}</span><span className="text-right font-medium">{val}</span></div>)}</div>
          {Object.entries(secciones).map(([s, filas]) => <div key={s}><h3 className="mb-2 mt-5 text-sm font-semibold uppercase tracking-wide text-gray-600">{s}</h3>
            <div className="card divide-y">{filas.map(([k, val]) => <div key={k} className="flex justify-between gap-6 px-4 py-2 text-sm"><span className="text-gray-500">{k}</span><span className="text-right font-medium">{val}</span></div>)}</div></div>)}
        </div>
        <div className="lg:col-span-2">
          <div className="card sticky top-20 p-5">
            <div className="text-sm text-gray-500">{v.modelos?.marcas?.nombre} · {v.modelos?.categoria?.toUpperCase()}</div>
            <h1 className="text-2xl font-bold">{v.modelos?.nombre} {v.version}</h1>
            <div className="mt-3 flex items-end gap-3">
              <div className="text-3xl font-extrabold text-navy">{Number(precio) > 0 ? usd(precio) : 'Precio por confirmar'}</div>
              {v.precio_promocion && <div className="pb-1 text-gray-400 line-through">{usd(v.precio)}</div>}
            </div>
            <div className="mt-2 flex items-center gap-2 text-sm"><span className={`badge ${d.color}`}>{d.nombre}</span>{v.sucursales && <span className="text-gray-500">en {v.sucursales.nombre}, {v.sucursales.ciudad}</span>}</div>
            <div className="mt-5 grid gap-2">
              <button className="btn-primary" onClick={() => setModal('cotizacion')}>Solicitar cotización</button>
              <div className="grid grid-cols-2 gap-2"><button className="btn-outline" onClick={() => setModal('prueba_manejo')}>Prueba de manejo</button><button className="btn-outline" onClick={() => setModal('visita')}>Agendar visita</button></div>
              <a className={`btn bg-[#25D366] text-white hover:opacity-90 ${p.whatsapp_comercial || v.sucursales?.whatsapp ? '' : 'pointer-events-none opacity-40'}`} target="_blank" rel="noreferrer"
                href={waLink(v.sucursales?.whatsapp || p.whatsapp_comercial, `Hola, me interesa el ${nombreVehiculo(v)}${Number(precio) > 0 ? ` (${usd(precio)})` : ''}. ${location.href}`)}>WhatsApp</a>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <button className="btn-outline" onClick={() => fav.toggle(v.id)}>{fav.tiene(v.id) ? '♥ En favoritos' : '♡ Favorito'}</button>
                <button className="btn-outline" onClick={() => cmp.toggle(v.id)}>{cmp.tiene(v.id) ? '✓ Comparando' : '⇄ Comparar'}</button>
              </div>
            </div>
            {Number(precio) > 0 && <div className="mt-6 border-t pt-4"><h3 className="mb-2 font-semibold">Opciones de financiamiento</h3><SimuladorBox precio={precio} compacto onSolicitar={() => setModal('credito')} /></div>}
          </div>
        </div>
      </div>
      <Modal abierto={!!modal} onClose={() => setModal(null)} titulo={modal ? `${TITULOS[modal]} · ${nombreVehiculo(v)}` : ''} ancho="max-w-2xl">
        {modal && <SolicitudForm tipo={modal} vehiculoId={v.id} />}
      </Modal>
    </div>
  )
}
