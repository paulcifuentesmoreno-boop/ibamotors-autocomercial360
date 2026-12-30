import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import type { Etapa, Oportunidad } from '../../lib/types'
import { ETAPAS } from '../../lib/types'
import { alerta, useCambioEtapa } from '../../components/crm'
import { Cargando, ErrorBox } from '../../components/ui'
import { usd, nombreVehiculo } from '../../lib/format'
import { OP_SELECT } from './Prospectos'

export default function Embudo() {
  const q = useQuery<Oportunidad[]>(() => supabase.from('oportunidades').select(OP_SELECT).order('updated_at', { ascending: false }).limit(1000))
  const { mover, modal } = useCambioEtapa(q.recargar)
  const [drag, setDrag] = useState<string | null>(null)
  const [sobre, setSobre] = useState<Etapa | null>(null)
  const ops = q.data ?? []
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Embudo comercial</h1>
      <p className="mb-4 text-sm text-gray-500">Arrastre las tarjetas entre etapas (o use el selector en celular). Cada cambio queda en el historial.</p>
      <ErrorBox error={q.error} />
      {q.cargando ? <Cargando /> : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {ETAPAS.map(et => { const col = ops.filter(o => o.etapa === et.id); const total = col.reduce((s, o) => s + Number(o.valor_venta ?? o.valor_estimado ?? 0), 0); return (
            <div key={et.id} onDragOver={e => { e.preventDefault(); setSobre(et.id) }} onDragLeave={() => setSobre(null)}
              onDrop={() => { const o = ops.find(x => x.id === drag); if (o) mover(o, et.id); setDrag(null); setSobre(null) }}
              className={`flex w-64 shrink-0 flex-col rounded-xl bg-gray-100 p-2 ${sobre === et.id ? 'ring-2 ring-navy-400' : ''}`}>
              <div className="mb-2 flex items-center justify-between px-1"><span className={`badge ${et.color}`}>{et.nombre}</span><span className="text-xs text-gray-500">{col.length} · {usd(total)}</span></div>
              <div className="flex min-h-[80px] flex-col gap-2">
                {col.map(o => { const a = alerta(o); return (
                  <div key={o.id} draggable onDragStart={() => setDrag(o.id)} className="cursor-grab rounded-lg bg-white p-3 text-sm shadow-sm active:cursor-grabbing">
                    <Link to={`/crm/cliente/${o.cliente_id}`} className="font-medium hover:text-navy">{o.clientes?.nombres} {o.clientes?.apellidos}</Link>
                    <div className="truncate text-xs text-gray-500">{o.vehiculos ? nombreVehiculo(o.vehiculos) : o.tipo_solicitud}</div>
                    <div className="mt-1 flex items-center justify-between text-xs"><span className="font-semibold">{usd(o.valor_venta ?? o.valor_estimado)}</span><span className="text-gray-400">{o.perfiles?.nombre?.split(' ')[0] ?? '—'}</span></div>
                    {a && <div className="mt-1 text-[11px] font-medium text-red-600">⚠ {a}</div>}
                    {['negociacion', 'financiamiento', 'reservado', 'ganado'].includes(o.etapa) && <Link to={`/crm/expediente/${o.id}`} className="mt-1 block text-[11px] font-medium text-navy">📄 Hoja de Negociación</Link>}
                    <select className="mt-2 w-full rounded border border-gray-200 text-xs lg:hidden" value={o.etapa} onChange={e => mover(o, e.target.value as Etapa)}>{ETAPAS.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
                  </div>) })}
              </div>
            </div>) })}
        </div>
      )}
      {modal}
    </div>
  )
}
