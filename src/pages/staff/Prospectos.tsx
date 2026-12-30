import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Oportunidad } from '../../lib/types'
import { ETAPAS } from '../../lib/types'
import { EtapaBadge, NuevoProspecto, alerta, useAsesores } from '../../components/crm'
import { Cargando, ErrorBox, Kpi, useToast } from '../../components/ui'
import { fechaHora, nombreVehiculo, usd, errMsg } from '../../lib/format'
import { useAuth } from '../../lib/auth'

export const OP_SELECT = `*, clientes(*), vehiculos(${VEH_SELECT}), perfiles!oportunidades_asesor_id_fkey(id, nombre)`

export default function Prospectos() {
  const { tiene } = useAuth()
  const toast = useToast()
  const asesores = useAsesores()
  const q = useQuery<Oportunidad[]>(() => supabase.from('oportunidades').select(OP_SELECT).order('created_at', { ascending: false }).limit(500))
  const [filtro, setFiltro] = useState<'abiertas' | 'nuevos' | 'alertas' | 'todas'>('abiertas')
  const [buscar, setBuscar] = useState('')
  const ops = q.data ?? []
  const lista = useMemo(() => ops.filter(o => {
    if (filtro === 'abiertas' && ['ganado', 'perdido'].includes(o.etapa)) return false
    if (filtro === 'nuevos' && o.etapa !== 'nuevo') return false
    if (filtro === 'alertas' && !alerta(o)) return false
    if (buscar) { const t = buscar.toLowerCase(); return `${o.clientes?.nombres} ${o.clientes?.apellidos} ${o.clientes?.telefono} ${o.clientes?.identificacion}`.toLowerCase().includes(t) }
    return true
  }), [ops, filtro, buscar])
  async function asignar(o: Oportunidad, asesor_id: string) {
    const { error } = await supabase.from('oportunidades').update({ asesor_id: asesor_id || null }).eq('id', o.id)
    if (!error) await supabase.from('clientes').update({ asesor_id: asesor_id || null }).eq('id', o.cliente_id)
    if (error) toast(errMsg(error), 'error'); else { toast('Asignación actualizada'); q.recargar() }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Prospectos</h1><NuevoProspecto onOk={q.recargar} /></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi titulo="Nuevos" valor={ops.filter(o => o.etapa === 'nuevo').length} />
        <Kpi titulo="Abiertos" valor={ops.filter(o => !['ganado', 'perdido'].includes(o.etapa)).length} />
        <Kpi titulo="Con alerta" valor={<span className="text-red-600">{ops.filter(o => alerta(o)).length}</span>} />
        <Kpi titulo="Sin asignar" valor={ops.filter(o => !o.asesor_id).length} />
      </div>
      <div className="flex flex-wrap gap-2">
        {(['abiertas', 'nuevos', 'alertas', 'todas'] as const).map(f => <button key={f} onClick={() => setFiltro(f)} className={filtro === f ? 'btn-dark !py-1.5' : 'btn-outline !py-1.5'}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        <input className="input ml-auto max-w-xs" placeholder="Buscar nombre, teléfono, cédula…" value={buscar} onChange={e => setBuscar(e.target.value)} />
      </div>
      <ErrorBox error={q.error} />
      {q.cargando ? <Cargando /> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-[860px]">
          <thead className="bg-gray-50"><tr><th className="th">Cliente</th><th className="th">Interés</th><th className="th">Solicitud</th><th className="th">Etapa</th><th className="th">Asesor</th><th className="th">Ingreso</th><th className="th">Alerta</th></tr></thead>
          <tbody>{lista.map(o => { const a = alerta(o); return (
            <tr key={o.id} className="hover:bg-gray-50">
              <td className="td"><Link to={`/crm/cliente/${o.cliente_id}`} className="font-medium text-navy hover:underline">{o.clientes?.nombres} {o.clientes?.apellidos}</Link><div className="text-xs text-gray-500">{o.clientes?.telefono} · {o.clientes?.ciudad}</div></td>
              <td className="td">{o.vehiculos ? nombreVehiculo(o.vehiculos) : o.clientes?.tipo_vehiculo_interes ?? '—'}<div className="text-xs text-gray-500">{o.valor_estimado ? usd(o.valor_estimado) : o.clientes?.presupuesto ? `Presup. ${usd(o.clientes.presupuesto)}` : ''}</div></td>
              <td className="td text-xs">{o.tipo_solicitud.replace('_', ' ')}</td>
              <td className="td"><EtapaBadge e={o.etapa} /></td>
              <td className="td">{tiene('supervisor', 'gerente', 'admin') ? (
                <select className="input !py-1 text-xs" value={o.asesor_id ?? ''} onChange={e => asignar(o, e.target.value)}><option value="">Sin asignar</option>{asesores.map(s => <option key={s.id} value={s.id}>{s.nombre || s.email}</option>)}</select>
              ) : <span className="text-xs">{o.perfiles?.nombre ?? 'Sin asignar'}</span>}</td>
              <td className="td text-xs text-gray-500">{fechaHora(o.created_at)}</td>
              <td className="td">{a && <span className="badge bg-red-100 text-red-700">{a}</span>}</td>
            </tr>) })}
            {!lista.length && <tr><td colSpan={7} className="td py-8 text-center text-gray-500">Sin resultados</td></tr>}
          </tbody>
        </table></div>
      )}
      <p className="text-xs text-gray-400">Etapas: {ETAPAS.map(e => e.nombre).join(' · ')}</p>
    </div>
  )
}
