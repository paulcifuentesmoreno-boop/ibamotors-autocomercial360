import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Marca, Vehiculo } from '../../lib/types'
import { CATEGORIAS } from '../../lib/types'
import { VehiculoCard } from '../../components/VehiculoCard'
import { Cargando, ErrorBox, Vacio } from '../../components/ui'

export default function Catalogo() {
  const [sp, setSp] = useSearchParams()
  const cat = sp.get('cat') || '', q = sp.get('q') || '', marca = sp.get('marca') || '', max = sp.get('max') || '', orden = sp.get('orden') || 'recientes'
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n) }
  const vs = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).eq('publicado', true).neq('disponibilidad', 'vendido').order('created_at', { ascending: false }))
  const marcas = useQuery<Marca[]>(() => supabase.from('marcas').select('*').eq('activa', true).order('nombre'))
  const lista = useMemo(() => {
    let l = vs.data ?? []
    if (cat === 'usado') l = l.filter(v => v.condicion === 'usado')
    else if (cat) l = l.filter(v => v.modelos?.categoria === cat)
    if (marca) l = l.filter(v => v.modelos?.marca_id === marca)
    if (max) l = l.filter(v => (v.precio_promocion ?? v.precio) <= Number(max))
    if (q) { const t = q.toLowerCase(); l = l.filter(v => `${v.modelos?.marcas?.nombre} ${v.modelos?.nombre} ${v.version} ${v.anio}`.toLowerCase().includes(t)) }
    const p = (v: Vehiculo) => v.precio_promocion ?? v.precio
    if (orden === 'precio_asc') l = [...l].sort((a, b) => p(a) - p(b))
    if (orden === 'precio_desc') l = [...l].sort((a, b) => p(b) - p(a))
    return l
  }, [vs.data, cat, marca, max, q, orden])
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-bold">Catálogo{cat && ` · ${CATEGORIAS.find(c => c.id === cat)?.nombre ?? ''}`}</h1>
      <div className="mt-5 grid gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <input className="input" placeholder="Buscar…" value={q} onChange={e => set('q', e.target.value)} />
        <select className="input" value={cat} onChange={e => set('cat', e.target.value)}><option value="">Todas las categorías</option>{CATEGORIAS.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <select className="input" value={marca} onChange={e => set('marca', e.target.value)}><option value="">Todas las marcas</option>{marcas.data?.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
        <input className="input" type="number" placeholder="Precio máximo USD" value={max} onChange={e => set('max', e.target.value)} />
        <select className="input" value={orden} onChange={e => set('orden', e.target.value)}><option value="recientes">Más recientes</option><option value="precio_asc">Menor precio</option><option value="precio_desc">Mayor precio</option></select>
      </div>
      <div className="mt-6"><ErrorBox error={vs.error} /></div>
      {vs.cargando ? <Cargando /> : lista.length ? (<>
        <p className="mb-3 text-sm text-gray-500">{lista.length} vehículo(s)</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{lista.map(v => <VehiculoCard key={v.id} v={v} />)}</div>
      </>) : <Vacio texto="No encontramos vehículos con esos filtros." />}
    </div>
  )
}
