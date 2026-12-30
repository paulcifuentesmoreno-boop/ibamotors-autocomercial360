import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Cliente, Vehiculo } from '../../lib/types'
import { Cargando, Modal, useToast, Kpi } from '../../components/ui'
import { usd, fecha, nombreVehiculo, waLink, errMsg } from '../../lib/format'

interface Venta { id: string; cliente_id: string; vehiculo_id: string | null; valor: number; vin: string | null; placa: string | null; fecha_venta: string; fecha_entrega: string | null; garantia_hasta: string | null; proximo_mantenimiento: string | null; clientes?: Cliente; vehiculos?: Vehiculo; encuestas?: { puntaje: number }[] }

export default function Postventa() {
  const toast = useToast()
  const q = useQuery<Venta[]>(() => supabase.from('ventas').select(`*, clientes(*), vehiculos(${VEH_SELECT}), encuestas(puntaje)`).order('fecha_venta', { ascending: false }))
  const [ed, setEd] = useState<Venta | null>(null)
  const [enc, setEnc] = useState<Venta | null>(null)
  const [puntaje, setPuntaje] = useState(10), [com, setCom] = useState('')
  const hoy = new Date().toISOString().slice(0, 10)
  const en30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)
  const vs = q.data ?? []
  const notas = vs.flatMap(v => v.encuestas?.map(e => e.puntaje) ?? [])
  const nps = notas.length ? Math.round((notas.filter(n => n >= 9).length - notas.filter(n => n <= 6).length) / notas.length * 100) : null
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Postventa</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi titulo="Vehículos vendidos" valor={vs.length} />
        <Kpi titulo="Pendientes de entrega" valor={vs.filter(v => !v.fecha_entrega || v.fecha_entrega > hoy).length} />
        <Kpi titulo="Mantenimientos próximos 30 días" valor={vs.filter(v => v.proximo_mantenimiento && v.proximo_mantenimiento <= en30).length} />
        <Kpi titulo="NPS" valor={nps ?? '—'} sub={`${notas.length} encuesta(s)`} />
      </div>
      {q.cargando ? <Cargando /> : <div className="card overflow-x-auto"><table className="w-full min-w-[900px]">
        <thead className="bg-gray-50"><tr><th className="th">Cliente</th><th className="th">Vehículo</th><th className="th">Venta</th><th className="th">Entrega</th><th className="th">Garantía</th><th className="th">Mantenimiento</th><th className="th">Encuesta</th><th className="th" /></tr></thead>
        <tbody>{vs.map(v => (
          <tr key={v.id}>
            <td className="td"><Link to={`/crm/cliente/${v.cliente_id}`} className="text-navy">{v.clientes?.nombres} {v.clientes?.apellidos}</Link></td>
            <td className="td text-xs">{nombreVehiculo(v.vehiculos)}<div className="text-gray-500">{v.placa ?? ''} {v.vin ?? ''}</div></td>
            <td className="td text-xs">{fecha(v.fecha_venta)}<div className="font-semibold">{usd(v.valor)}</div></td>
            <td className="td text-xs">{fecha(v.fecha_entrega)}</td>
            <td className="td text-xs">{fecha(v.garantia_hasta)}</td>
            <td className={`td text-xs ${v.proximo_mantenimiento && v.proximo_mantenimiento <= en30 ? 'font-semibold text-amber-700' : ''}`}>{fecha(v.proximo_mantenimiento)}</td>
            <td className="td text-xs">{v.encuestas?.length ? `${v.encuestas[0].puntaje}/10` : <button className="text-navy" onClick={() => setEnc(v)}>Registrar</button>}</td>
            <td className="td"><div className="flex gap-1"><button className="btn-outline !px-2 !py-1 text-xs" onClick={() => setEd(v)}>Editar</button>
              <a className="btn-outline !px-2 !py-1 text-xs" target="_blank" rel="noreferrer" href={waLink(v.clientes?.telefono, `Hola ${v.clientes?.nombres}, le recordamos que su ${nombreVehiculo(v.vehiculos)} tiene mantenimiento programado el ${fecha(v.proximo_mantenimiento)}. ¿Desea agendarlo?`)}>Recordar</a></div></td>
          </tr>))}
          {!vs.length && <tr><td colSpan={8} className="td py-8 text-center text-gray-500">Las ventas se registran al mover una oportunidad a “Ganado”.</td></tr>}</tbody>
      </table></div>}
      {ed && <Modal abierto onClose={() => setEd(null)} titulo="Datos de entrega y postventa">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
          e.preventDefault()
          const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
          const { error } = await supabase.from('ventas').update({ vin: fd.vin || null, placa: fd.placa || null, fecha_entrega: fd.fecha_entrega || null, garantia_hasta: fd.garantia_hasta || null, proximo_mantenimiento: fd.proximo_mantenimiento || null }).eq('id', ed.id)
          if (error) return toast(errMsg(error), 'error')
          if (ed.vehiculo_id) await supabase.from('vehiculos').update({ disponibilidad: 'vendido' }).eq('id', ed.vehiculo_id).eq('stock', 1)
          toast('Venta actualizada'); setEd(null); q.recargar()
        }}>
          <div><label className="label">VIN / chasis</label><input name="vin" className="input" defaultValue={ed.vin ?? ''} /></div>
          <div><label className="label">Placa</label><input name="placa" className="input" defaultValue={ed.placa ?? ''} /></div>
          <div><label className="label">Fecha de entrega</label><input name="fecha_entrega" type="date" className="input" defaultValue={ed.fecha_entrega ?? ''} /></div>
          <div><label className="label">Garantía hasta</label><input name="garantia_hasta" type="date" className="input" defaultValue={ed.garantia_hasta ?? ''} /></div>
          <div><label className="label">Próximo mantenimiento</label><input name="proximo_mantenimiento" type="date" className="input" defaultValue={ed.proximo_mantenimiento ?? ''} /></div>
          <button className="btn-primary sm:col-span-2">Guardar</button>
        </form>
      </Modal>}
      <Modal abierto={!!enc} onClose={() => setEnc(null)} titulo="Encuesta de satisfacción">
        <div className="space-y-3"><label className="label">¿Qué tan probable es que nos recomiende? (0-10)</label>
          <div className="flex flex-wrap gap-1">{Array.from({ length: 11 }, (_, i) => <button key={i} onClick={() => setPuntaje(i)} className={`h-9 w-9 rounded-lg border text-sm ${puntaje === i ? 'bg-navy text-white' : ''}`}>{i}</button>)}</div>
          <textarea className="input" rows={2} placeholder="Comentario" value={com} onChange={e => setCom(e.target.value)} />
          <button className="btn-primary w-full" onClick={async () => { const { error } = await supabase.from('encuestas').insert({ venta_id: enc!.id, puntaje, comentario: com }); if (error) return toast(errMsg(error), 'error'); toast('Encuesta registrada'); setEnc(null); setCom(''); q.recargar() }}>Guardar</button></div>
      </Modal>
    </div>
  )
}
