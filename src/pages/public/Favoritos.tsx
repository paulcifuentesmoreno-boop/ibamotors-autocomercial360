import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Vehiculo } from '../../lib/types'
import { useListaLocal } from '../../lib/local'
import { VehiculoCard } from '../../components/VehiculoCard'
import { Vacio } from '../../components/ui'

export default function Favoritos() {
  const fav = useListaLocal('favoritos')
  const { data } = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).in('id', fav.lista.length ? fav.lista : ['00000000-0000-0000-0000-000000000000']), [fav.lista.join(',')])
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Mis favoritos</h1>
      {data?.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{data.map(v => <VehiculoCard key={v.id} v={v} />)}</div>
        : <Vacio texto="Aún no tienes favoritos."><Link to="/catalogo" className="btn-dark">Explorar catálogo</Link></Vacio>}
    </div>
  )
}
