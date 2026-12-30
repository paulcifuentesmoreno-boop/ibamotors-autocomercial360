import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import { Cargando, Vacio } from '../../components/ui'
import { fecha } from '../../lib/format'

interface Promo { id: string; titulo: string; descripcion: string | null; imagen_url: string | null; vehiculo_id: string | null; fin: string | null }
export default function Promociones() {
  const hoy = new Date().toISOString().slice(0, 10)
  const { data, cargando } = useQuery<Promo[]>(() => supabase.from('promociones').select('*').eq('activa', true).lte('inicio', hoy).or(`fin.is.null,fin.gte.${hoy}`))
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Promociones vigentes</h1>
      {cargando ? <Cargando /> : data?.length ? <div className="grid gap-5 md:grid-cols-2">{data.map(p => (
        <div key={p.id} className="card overflow-hidden">
          {p.imagen_url && <img src={p.imagen_url} alt="" className="aspect-[21/9] w-full object-cover" />}
          <div className="p-5"><h2 className="text-xl font-semibold">{p.titulo}</h2>{p.descripcion && <p className="mt-1 text-gray-600">{p.descripcion}</p>}
            <div className="mt-3 flex items-center justify-between text-sm">{p.fin && <span className="text-gray-500">Válido hasta {fecha(p.fin)}</span>}{p.vehiculo_id && <Link to={`/vehiculo/${p.vehiculo_id}`} className="btn-dark">Ver vehículo</Link>}</div></div>
        </div>))}</div> : <Vacio texto="No hay promociones vigentes en este momento." />}
    </div>
  )
}
