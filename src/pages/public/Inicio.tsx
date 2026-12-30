import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Vehiculo } from '../../lib/types'
import { CATEGORIAS } from '../../lib/types'
import { VehiculoCard, Foto } from '../../components/VehiculoCard'
import { Cargando, Vacio, Modal } from '../../components/ui'
import { usd, nombreVehiculo } from '../../lib/format'
import { SolicitudForm } from '../../components/SolicitudForm'
import icono from '../../assets/icono.png'

export default function Inicio() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [info, setInfo] = useState(false)
  const dest = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).eq('publicado', true).eq('destacado', true).limit(6))
  const ult = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).eq('publicado', true).order('created_at', { ascending: false }).limit(8))
  const heroe = dest.data?.[0]
  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        {heroe?.imagenes?.[0] && <img src={heroe.imagenes[0]} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-[#B81019]/40" />
        <div className="marca-grad absolute -right-24 -top-24 h-72 w-72 rotate-12 rounded-[3rem] opacity-25 blur-2xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:py-28">
          <img src={icono} alt="IBAMOTORS" className="h-16 w-auto" />
          <h1 className="mt-3 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">El vehículo que necesitas, para trabajar o para disfrutar.</h1>
          <p className="mt-4 max-w-xl text-gray-300">Autos, SUV, camionetas y camiones nuevos y usados. Cotiza, simula tu crédito y agenda tu prueba de manejo en minutos.</p>
          <form onSubmit={e => { e.preventDefault(); nav(`/catalogo?q=${encodeURIComponent(q)}`) }} className="mt-8 flex max-w-xl gap-2 rounded-xl bg-white p-1.5">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Busca por marca, modelo o versión…" className="flex-1 rounded-lg px-3 text-ink outline-none" />
            <button className="btn-primary">Buscar</button>
          </form>
          {heroe && <Link to={`/vehiculo/${heroe.id}`} className="mt-6 inline-block text-sm text-gray-300 hover:text-white">Destacado: {nombreVehiculo(heroe)} · desde {usd(heroe.precio_promocion ?? heroe.precio)} →</Link>}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {CATEGORIAS.map(c => (
            <Link key={c.id} to={`/catalogo?cat=${c.id}`} className="card flex h-24 items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 font-semibold transition hover:border-transparent hover:text-white hover:[background-image:linear-gradient(135deg,#CB071D,#F2611D)]">{c.nombre}</Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10">
        <div className="mb-4 flex items-end justify-between"><h2 className="text-2xl font-bold">Vehículos destacados</h2><Link to="/catalogo" className="text-sm text-navy hover:underline">Ver todo el catálogo →</Link></div>
        {dest.cargando ? <Cargando /> : dest.data?.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{dest.data.map(v => <VehiculoCard key={v.id} v={v} />)}</div>
          : <Vacio texto="Aún no hay vehículos destacados. El administrador puede marcarlos desde el panel." />}
      </section>

      {(ult.data?.length ?? 0) > 0 && (
        <section className="bg-gray-50 py-10"><div className="mx-auto max-w-7xl px-4">
          <h2 className="mb-4 text-2xl font-bold">Recién llegados</h2>
          <div className="flex snap-x gap-4 overflow-x-auto pb-2">
            {ult.data!.map(v => (
              <Link key={v.id} to={`/vehiculo/${v.id}`} className="card w-64 shrink-0 snap-start overflow-hidden">
                <Foto v={v} className="aspect-[16/10] w-full" />
                <div className="p-3"><div className="truncate text-sm font-semibold">{nombreVehiculo(v)}</div><div className="text-sm text-navy">{usd(v.precio_promocion ?? v.precio)}</div></div>
              </Link>
            ))}
          </div>
        </div></section>
      )}

      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-12 md:grid-cols-3">
        <div className="card p-6"><h3 className="font-semibold">Simula tu crédito</h3><p className="mt-1 text-sm text-gray-600">Calcula tu cuota mensual estimada según entrada y plazo.</p><Link to="/simulador" className="btn-dark mt-4">Simular</Link></div>
        <div className="card p-6"><h3 className="font-semibold">Prueba de manejo</h3><p className="mt-1 text-sm text-gray-600">Elige el día y la hora; un asesor te confirma.</p><Link to="/agendar?tipo=prueba_manejo" className="btn-dark mt-4">Agendar</Link></div>
        <div className="card p-6"><h3 className="font-semibold">¿Necesitas asesoría?</h3><p className="mt-1 text-sm text-gray-600">Cuéntanos qué buscas y te recomendamos opciones.</p><button onClick={() => setInfo(true)} className="btn-dark mt-4">Solicitar información</button></div>
      </section>
      <Modal abierto={info} onClose={() => setInfo(false)} titulo="Solicitar información" ancho="max-w-2xl"><SolicitudForm tipo="informacion" /></Modal>
    </>
  )
}
