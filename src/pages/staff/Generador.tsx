import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import { sincronizarHojas } from '../../lib/hojas'
import type { Oportunidad } from '../../lib/types'
import { OP_SELECT } from './Prospectos'
import { EtapaBadge } from '../../components/crm'
import { Cargando, Kpi, Modal } from '../../components/ui'
import { usd, nombreVehiculo } from '../../lib/format'
import { avance, leerExp, DOCUMENTOS } from '../../lib/expediente'
import { CUMP_TXT, estadoCump, estadoFact } from '../../lib/cumplimiento'

const CIERRE = ['negociacion', 'financiamiento', 'reservado', 'ganado']

/** Formato Generador: lista de expedientes de venta (reemplaza el Excel "FORMATO GENERADOR IBAMOTORS"). */
export default function Generador() {
  const nav = useNavigate()
  const q = useQuery<Oportunidad[]>(() => sincronizarHojas().then(() => supabase.from('oportunidades').select(OP_SELECT).order('updated_at', { ascending: false })))
  const [filtro, setFiltro] = useState<'todos' | 'proceso' | 'listos' | 'sin'>('todos')
  const [buscar, setBuscar] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [q2, setQ2] = useState('')
  const filas = useMemo(() => (q.data ?? []).map(o => { const d = leerExp(o.id); return { o, d, a: d ? avance(d) : null } })
    .filter(x => x.d || CIERRE.includes(x.o.etapa)), [q.data])
  if (q.cargando) return <Cargando />
  const listos = filas.filter(x => x.a && x.a.pct === 100).length
  const enProceso = filas.filter(x => x.a && x.a.pct < 100).length
  const sin = filas.filter(x => !x.d).length
  const vis = filas.filter(x => filtro === 'todos' || (filtro === 'listos' ? x.a?.pct === 100 : filtro === 'proceso' ? x.a && x.a.pct < 100 : !x.d))
    .filter(x => !buscar || `${x.o.clientes?.nombres} ${x.o.clientes?.apellidos} ${x.o.clientes?.identificacion ?? ''}`.toLowerCase().includes(buscar.toLowerCase()))
  const abiertas = (q.data ?? []).filter(o => !['perdido'].includes(o.etapa) && !filas.some(f => f.o.id === o.id && f.d))
    .filter(o => !q2 || `${o.clientes?.nombres} ${o.clientes?.apellidos}`.toLowerCase().includes(q2.toLowerCase()))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Hoja de Negociación</h1>
          <p className="text-sm text-gray-500">Expediente y documentación del cliente desde que decide la compra. Reemplaza el Excel "FORMATO GENERADOR IBAMOTORS 2026".</p></div>
        <button className="btn-primary" onClick={() => setNuevo(true)}>+ Nuevo expediente</button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi titulo="Clientes en cierre" valor={filas.length} sub="Negociación, financiamiento, reservado y ganado" />
        <Kpi titulo="Sin expediente" valor={sin} sub="Falta iniciar el formato" />
        <Kpi titulo="En proceso" valor={enProceso} sub="Datos incompletos" />
        <Kpi titulo="Completos" valor={listos} sub={`Listos para generar los ${DOCUMENTOS.length} documentos`} />
      </div>
      <div className="card overflow-x-auto">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          {([['todos', 'Todos'], ['sin', 'Sin expediente'], ['proceso', 'En proceso'], ['listos', 'Completos']] as const).map(([k, t]) =>
            <button key={k} onClick={() => setFiltro(k)} className={`rounded-lg border px-3 py-1 text-xs ${filtro === k ? 'marca-grad border-transparent text-white' : ''}`}>{t}</button>)}
          <input className="input ml-auto !w-64 !py-1.5 text-sm" placeholder="Buscar cliente o cédula…" value={buscar} onChange={e => setBuscar(e.target.value)} />
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-3">Cliente</th><th className="p-3">Vehículo</th><th className="p-3">Asesor</th><th className="p-3">Etapa</th><th className="p-3">Avance</th><th className="p-3">Documentos</th><th className="p-3">Cumplimiento / Factura</th><th className="p-3"></th></tr></thead>
          <tbody>
            {vis.map(({ o, d, a }) => (
              <tr key={o.id} className="border-t">
                <td className="p-3"><Link to={`/crm/cliente/${o.cliente_id}`} className="font-medium hover:text-navy">{o.clientes?.nombres} {o.clientes?.apellidos}</Link><div className="text-xs text-gray-500">{d?.cedula || o.clientes?.identificacion || 'Sin cédula'}</div></td>
                <td className="p-3">{o.vehiculos ? nombreVehiculo(o.vehiculos) : '—'}<div className="text-xs text-gray-500">{usd(o.valor_venta ?? o.valor_estimado)}</div></td>
                <td className="p-3">{o.perfiles?.nombre ?? '—'}</td>
                <td className="p-3"><EtapaBadge e={o.etapa} /></td>
                <td className="p-3 w-40">{a ? <><div className="h-2 rounded bg-gray-200"><div className={`h-2 rounded ${a.pct === 100 ? 'bg-emerald-500' : 'marca-grad'}`} style={{ width: `${a.pct}%` }} /></div><div className="mt-0.5 text-xs text-gray-500">{a.pct}% de datos</div></> : <span className="text-xs text-amber-700">No iniciado</span>}</td>
                <td className="p-3 text-xs">{a ? `${a.listos} de ${a.total} listos` : '—'}{d?._generado && <div className="text-emerald-700">Generado {new Date(d._generado).toLocaleDateString('es-EC')}</div>}</td>
                <td className="p-3 text-xs">{d ? <><span className={`badge ${CUMP_TXT[estadoCump(d)].c}`}>{CUMP_TXT[estadoCump(d)].t.split(' ')[0]}</span><div className="mt-1 text-gray-500">{estadoFact(d) === 'facturado' ? `Factura ${d.n_factura}` : 'Sin facturar'}</div></> : '—'}</td>
                <td className="p-3 text-right"><Link to={`/crm/expediente/${o.id}`} className={d ? 'btn-outline !py-1 text-xs' : 'btn-primary !py-1 text-xs'}>{d ? 'Abrir' : 'Iniciar'}</Link></td>
              </tr>))}
            {!vis.length && <tr><td colSpan={8} className="p-8 text-center text-gray-500">No hay expedientes con este filtro.</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal abierto={nuevo} onClose={() => setNuevo(false)} titulo="Nuevo expediente: elija la oportunidad">
        <input className="input mb-3" placeholder="Buscar cliente…" value={q2} onChange={e => setQ2(e.target.value)} autoFocus />
        <div className="max-h-80 divide-y overflow-y-auto">
          {abiertas.map(o => <button key={o.id} onClick={() => nav(`/crm/expediente/${o.id}`)} className="flex w-full items-center justify-between gap-2 px-1 py-2 text-left text-sm hover:bg-gray-50">
            <span><b>{o.clientes?.nombres} {o.clientes?.apellidos}</b><span className="block text-xs text-gray-500">{o.vehiculos ? nombreVehiculo(o.vehiculos) : o.tipo_solicitud} · {o.perfiles?.nombre ?? '—'}</span></span><EtapaBadge e={o.etapa} /></button>)}
          {!abiertas.length && <p className="p-4 text-center text-sm text-gray-500">No hay oportunidades abiertas.</p>}
        </div>
        <p className="mt-3 text-xs text-gray-500">¿Cliente nuevo? Regístrelo primero en Prospectos.</p>
      </Modal>
    </div>
  )
}
