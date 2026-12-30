import { Link } from 'react-router-dom'
import type { Vehiculo } from '../lib/types'
import { DISPONIBILIDAD } from '../lib/types'
import { usd, nombreVehiculo } from '../lib/format'
import { useListaLocal } from '../lib/local'

export function Foto({ v, className = '' }: { v: Vehiculo; className?: string }) {
  return v.imagenes?.[0]
    ? <img src={v.imagenes[0]} alt={nombreVehiculo(v)} className={`object-cover ${className}`} loading="lazy" />
    : <div className={`flex items-center justify-center bg-gradient-to-br from-ink-800 to-navy text-sm text-white/60 ${className}`}>Sin fotografía</div>
}

export function VehiculoCard({ v }: { v: Vehiculo }) {
  const fav = useListaLocal('favoritos')
  const cmp = useListaLocal('comparar', 3)
  const d = DISPONIBILIDAD[v.disponibilidad]
  return (
    <div className="card group overflow-hidden transition hover:shadow-lg">
      <Link to={`/vehiculo/${v.id}`} className="relative block">
        <Foto v={v} className="aspect-[16/10] w-full" />
        {v.es_ejemplo && <span className="badge absolute left-2 top-2 bg-yellow-300 text-ink">PRECIO REFERENCIAL</span>}
        {v.precio_promocion && <span className="badge absolute right-2 top-2 bg-navy text-white">Promoción</span>}
      </Link>
      <div className="p-4">
        <div className="text-xs uppercase tracking-wide text-gray-500">{v.modelos?.marcas?.nombre} · {v.condicion === 'usado' ? 'Usado' : 'Nuevo'} · {v.anio}</div>
        <Link to={`/vehiculo/${v.id}`} className="mt-0.5 block font-semibold hover:text-navy">{v.modelos?.nombre} {v.version}</Link>
        <div className="mt-2 flex items-end justify-between">
          <div>
            {v.precio_promocion ? (<><div className="text-xs text-gray-400 line-through">{usd(v.precio)}</div><div className="text-lg font-bold text-navy">{usd(v.precio_promocion)}</div></>)
              : <div className="text-lg font-bold">{usd(v.precio)}</div>}
          </div>
          <span className={`badge ${d.color}`}>{d.nombre}</span>
        </div>
        <div className="mt-3 flex gap-2">
          <Link to={`/vehiculo/${v.id}`} className="btn-dark flex-1 !py-1.5">Ver ficha</Link>
          <button onClick={() => fav.toggle(v.id)} className="btn-outline !px-2.5 !py-1.5" title="Favorito" aria-label="Favorito">{fav.tiene(v.id) ? '♥' : '♡'}</button>
          <button onClick={() => cmp.toggle(v.id)} className={`btn-outline !px-2.5 !py-1.5 ${cmp.tiene(v.id) ? '!border-navy !text-navy' : ''}`} title="Comparar">⇄</button>
        </div>
      </div>
    </div>
  )
}
