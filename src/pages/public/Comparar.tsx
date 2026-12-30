import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Vehiculo } from '../../lib/types'
import { DISPONIBILIDAD } from '../../lib/types'
import { useListaLocal } from '../../lib/local'
import { Foto } from '../../components/VehiculoCard'
import { usd } from '../../lib/format'
import { Vacio } from '../../components/ui'

export default function Comparar() {
  const cmp = useListaLocal('comparar', 3)
  const key = cmp.lista.join(',')
  const { data } = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).in('id', cmp.lista.length ? cmp.lista : ['00000000-0000-0000-0000-000000000000']), [key])
  const vs = data ?? []
  const filas: [string, (v: Vehiculo) => string | number | null][] = [
    ['Precio', v => usd(v.precio_promocion ?? v.precio)], ['Disponibilidad', v => DISPONIBILIDAD[v.disponibilidad].nombre], ['Año', v => v.anio],
    ['Categoría', v => v.modelos?.categoria ?? ''], ['Condición', v => v.condicion], ['Kilometraje', v => v.kilometraje], ['Motor', v => v.motor], ['Potencia', v => v.potencia],
    ['Transmisión', v => v.transmision], ['Tracción', v => v.traccion], ['Combustible', v => v.combustible], ['Pasajeros', v => v.pasajeros], ['Carga', v => v.capacidad_carga],
  ]
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-bold">Comparador</h1>
      <p className="text-sm text-gray-500">Hasta 3 vehículos. Agrégalos con el botón ⇄ del catálogo.</p>
      {!vs.length ? <div className="mt-6"><Vacio texto="No has agregado vehículos para comparar."><Link to="/catalogo" className="btn-dark">Ir al catálogo</Link></Vacio></div> : (
        <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[640px]">
          <thead><tr><th className="w-40" />{vs.map(v => <th key={v.id} className="p-2 text-left align-top"><Foto v={v} className="aspect-[16/10] w-full rounded-lg" /><Link to={`/vehiculo/${v.id}`} className="mt-2 block font-semibold">{v.modelos?.marcas?.nombre} {v.modelos?.nombre} {v.version}</Link><button onClick={() => cmp.quitar(v.id)} className="text-xs text-red-600">Quitar</button></th>)}</tr></thead>
          <tbody>{filas.map(([k, f]) => <tr key={k}><td className="td font-medium text-gray-500">{k}</td>{vs.map(v => <td key={v.id} className="td">{f(v) ?? '—'}</td>)}</tr>)}</tbody>
        </table></div>
      )}
    </div>
  )
}
